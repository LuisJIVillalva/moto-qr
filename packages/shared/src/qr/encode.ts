import type { PublicProjection } from '../profile/projection';
import type { BloodType, EmergencyContact } from '../profile/schema';
import { createTextEncoder, type TextEncoderLike } from '../platform';

/** Tope del contenido del QR en bytes UTF-8 (no en caracteres). */
export const QR_MAX_BYTES = 350;
/** Nivel de corrección de errores: ~25% del QR puede dañarse y seguir leyéndose. */
export const QR_ERROR_CORRECTION = 'Q';

export const QR_HEADER = 'EMERGENCIA MEDICA - MotoQR';
export const QR_TRUNCATED_NOTE = '(Datos recortados: ver ficha completa)';
const ELLIPSIS = '…';

export interface QrText {
  /** Texto plano que va dentro del QR. */
  text: string;
  /** `true` si algún dato público no entró y quedó solo en la ficha web. */
  truncated: boolean;
}

let encoder: TextEncoderLike | undefined;
export const byteLength = (value: string): number =>
  (encoder ??= createTextEncoder()).encode(value).length;

const bloodLabel = (bloodType: BloodType): string =>
  bloodType === 'unknown' ? 'Desconocido' : bloodType;

const contactLine = (contact: EmergencyContact, withRelationship: boolean): string => {
  const relationship = withRelationship && contact.relationship ? ` (${contact.relationship})` : '';
  return `Contacto: ${contact.name}${relationship} ${contact.phone}`;
};

/**
 * Una línea candidata: `variants` va de la más completa a la más corta.
 * Si ninguna entra en el espacio disponible, la línea se omite.
 */
interface Candidate {
  /** Posición en el texto final (orden de lectura). */
  position: number;
  variants: string[];
}

const listVariants = (label: string, items: string[]): string[] => {
  const variants = [`${label}: ${items.join(', ')}`];
  for (let count = items.length - 1; count >= 1; count--) {
    variants.push(`${label}: ${items.slice(0, count).join(', ')} ${ELLIPSIS}`);
  }
  return variants;
};

/**
 * Candidatos en orden de PRIORIDAD (spec emergency-qr): primero grupo sanguíneo,
 * alergias y contacto principal; después condiciones y nombre.
 */
const candidatesByPriority = (projection: PublicProjection): Candidate[] => {
  const candidates: Candidate[] = [];

  if (projection.bloodType !== undefined) {
    candidates.push({ position: 2, variants: [`Sangre: ${bloodLabel(projection.bloodType)}`] });
  }
  if (projection.allergies !== undefined) {
    candidates.push({
      position: 3,
      variants:
        projection.allergies.length > 0
          ? listVariants('Alergias', projection.allergies)
          : ['Alergias: no registradas'],
    });
  }
  const [primary] = projection.contacts;
  if (primary !== undefined) {
    candidates.push({
      position: 5,
      variants: [contactLine(primary, true), contactLine(primary, false)],
    });
  }
  if (projection.conditions !== undefined && projection.conditions.length > 0) {
    candidates.push({ position: 4, variants: listVariants('Condiciones', projection.conditions) });
  }
  if (projection.displayName !== undefined) {
    candidates.push({ position: 1, variants: [`Nombre: ${projection.displayName}`] });
  }

  return candidates;
};

const join = (lines: string[]): string => lines.join('\n');

/**
 * Codifica los datos vitales públicos como texto plano legible por cualquier lector
 * de QR sin internet, terminando con el link a la ficha completa.
 *
 * Si todo no entra en {@link QR_MAX_BYTES}, incluye los datos por prioridad, recorta
 * listas largas y agrega {@link QR_TRUNCATED_NOTE}.
 */
export const encodeQrText = (projection: PublicProjection, url: string): QrText => {
  const urlLine = `Ficha completa: ${url}`;
  const candidates = candidatesByPriority(projection);

  const build = (chosen: { position: number; line: string }[], truncated: boolean): string =>
    join([
      QR_HEADER,
      ...[...chosen].sort((a, b) => a.position - b.position).map((c) => c.line),
      ...(truncated ? [QR_TRUNCATED_NOTE] : []),
      urlLine,
    ]);

  const full = build(
    candidates.map((c) => ({ position: c.position, line: c.variants[0] ?? '' })),
    false,
  );
  if (byteLength(full) <= QR_MAX_BYTES) return { text: full, truncated: false };

  const minimal = build([], true);
  if (byteLength(minimal) > QR_MAX_BYTES) {
    throw new RangeError(`La URL es demasiado larga para el QR (${String(byteLength(url))} bytes)`);
  }

  // Cada línea ocupa su largo + 1 byte del salto de línea.
  const cost = (line: string): number => byteLength(line) + 1;
  let remaining = QR_MAX_BYTES - byteLength(minimal);

  // Pasada 1: reservar la variante MÁS CORTA de cada dato, por prioridad, para que un
  // dato de alta prioridad muy largo (p. ej. muchas alergias) no deje afuera a los demás.
  const chosen: { position: number; line: string; candidate: Candidate }[] = [];
  for (const candidate of candidates) {
    const shortest = candidate.variants.at(-1);
    if (shortest !== undefined && cost(shortest) <= remaining) {
      chosen.push({ position: candidate.position, line: shortest, candidate });
      remaining -= cost(shortest);
    }
  }

  // Pasada 2: ampliar cada dato elegido, por prioridad, con lo que quede de espacio.
  for (const entry of chosen) {
    const available = remaining + cost(entry.line);
    const best = entry.candidate.variants.find((variant) => cost(variant) <= available);
    if (best !== undefined) {
      remaining = available - cost(best);
      entry.line = best;
    }
  }

  return { text: build(chosen, true), truncated: true };
};
