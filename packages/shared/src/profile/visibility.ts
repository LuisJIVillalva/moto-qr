import { z } from 'zod';

/**
 * Campos de la ficha cuya visibilidad elige el usuario.
 * Los contactos se dividen en principal (el primero) y secundarios.
 */
export const VISIBILITY_FIELDS = [
  'displayName',
  'birthDate',
  'bloodType',
  'allergies',
  'conditions',
  'medications',
  'insurance',
  'organDonor',
  'notes',
  'primaryContact',
  'secondaryContacts',
  'photo',
] as const;
export type VisibilityField = (typeof VISIBILITY_FIELDS)[number];

/** `true` = se muestra a quien escanea el QR. */
export type Visibility = Readonly<Record<VisibilityField, boolean>>;

/** Por defecto solo lo vital es público (minimización de datos). */
export const DEFAULT_VISIBILITY: Visibility = Object.freeze({
  displayName: true,
  birthDate: false,
  bloodType: true,
  allergies: true,
  conditions: true,
  medications: false,
  insurance: false,
  organDonor: false,
  notes: false,
  primaryContact: true,
  secondaryContacts: false,
  // La foto identifica a la persona: privada hasta que el usuario decida publicarla.
  photo: false,
});

/**
 * Un campo que falta (por ejemplo, `photo` en una visibilidad guardada por una versión
 * anterior de la app) toma su valor por defecto, en vez de descartar toda la visibilidad.
 */
export const visibilitySchema = z.object(
  Object.fromEntries(
    VISIBILITY_FIELDS.map((field) => [field, z.boolean().default(DEFAULT_VISIBILITY[field])]),
  ) as Record<VisibilityField, z.ZodDefault<z.ZodBoolean>>,
);

/** Devuelve una visibilidad nueva con un campo cambiado (no muta la original). */
export const setFieldVisibility = (
  visibility: Visibility,
  field: VisibilityField,
  isPublic: boolean,
): Visibility => ({ ...visibility, [field]: isPublic });

export const publicFields = (visibility: Visibility): VisibilityField[] =>
  VISIBILITY_FIELDS.filter((field) => visibility[field]);
