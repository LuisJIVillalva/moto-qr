import type { PublicProjection } from '../profile/projection';
import type { BloodType, EmergencyContact } from '../profile/schema';
import { createTextEncoder, type TextEncoderLike } from '../platform';

/**
 * El QR lleva SOLO la URL de la ficha: muchas cámaras nativas no saben abrir un QR de
 * texto (prueba de campo, ver design.md §5). Los datos vitales se IMPRIMEN como texto
 * junto al QR, para leerlos sin internet ni celular. Este módulo arma ese texto.
 */

/** Nivel de corrección de errores del QR: ~25% puede dañarse y seguir leyéndose. */
export const QR_ERROR_CORRECTION = 'Q';

/** Tope del texto impreso en bytes UTF-8: lo que entra legible en un sticker de ~6 cm. */
export const VITAL_SUMMARY_MAX_BYTES = 240;

export const STICKER_TITLE = 'EMERGENCIA MÉDICA – escanear';
export const VITAL_SUMMARY_TRUNCATED_NOTE = 'Más datos: escaneá el QR';
const ELLIPSIS = '…';

export interface VitalSummary {
  /** Líneas de texto en orden de lectura (sin título ni URL). */
  lines: string[];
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
    candidates.push({ position: 1, variants: [`Sangre: ${bloodLabel(projection.bloodType)}`] });
  }
  if (projection.allergies !== undefined) {
    candidates.push({
      position: 2,
      variants:
        projection.allergies.length > 0
          ? listVariants('Alergias', projection.allergies)
          : ['Alergias: no registradas'],
    });
  }
  const [primary] = projection.contacts;
  if (primary !== undefined) {
    candidates.push({
      position: 4,
      variants: [contactLine(primary, true), contactLine(primary, false)],
    });
  }
  if (projection.conditions !== undefined && projection.conditions.length > 0) {
    candidates.push({ position: 3, variants: listVariants('Condiciones', projection.conditions) });
  }
  if (projection.displayName !== undefined) {
    candidates.push({ position: 5, variants: [`Nombre: ${projection.displayName}`] });
  }

  return candidates;
};

const linesCost = (lines: string[]): number =>
  lines.reduce((total, line) => total + byteLength(line) + 1, 0);

/**
 * Arma el texto de los datos vitales públicos que se imprime junto al QR.
 *
 * Si todo no entra en {@link VITAL_SUMMARY_MAX_BYTES}, incluye los datos por prioridad
 * (sangre, alergias y contacto primero), recorta listas largas y agrega
 * {@link VITAL_SUMMARY_TRUNCATED_NOTE}.
 */
export const buildVitalSummary = (
  projection: PublicProjection,
  maxBytes: number = VITAL_SUMMARY_MAX_BYTES,
): VitalSummary => {
  const candidates = candidatesByPriority(projection);
  const ordered = (chosen: { position: number; line: string }[]): string[] =>
    [...chosen].sort((a, b) => a.position - b.position).map((c) => c.line);

  const full = ordered(
    candidates.map((c) => ({ position: c.position, line: c.variants[0] ?? '' })),
  );
  if (linesCost(full) <= maxBytes) return { lines: full, truncated: false };

  // Cada línea ocupa su largo + 1 byte del salto de línea.
  const cost = (line: string): number => byteLength(line) + 1;
  let remaining = maxBytes - cost(VITAL_SUMMARY_TRUNCATED_NOTE);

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

  return { lines: [...ordered(chosen), VITAL_SUMMARY_TRUNCATED_NOTE], truncated: true };
};
