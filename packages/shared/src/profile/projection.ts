import { z } from 'zod';

import {
  BLOOD_TYPES,
  emergencyContactSchema,
  insuranceSchema,
  MAX_CONTACTS,
  ORGAN_DONOR_OPTIONS,
  type EmergencyProfile,
} from './schema';
import type { Visibility } from './visibility';

/**
 * Parte pública de la ficha: lo único que sale del dispositivo (QR y servidor).
 * Un campo ausente significa que el usuario lo marcó como privado.
 *
 * La ficha web y el backend validan con este esquema lo que reciben; las claves
 * desconocidas se descartan.
 */
export const publicProjectionSchema = z.object({
  displayName: z.string().optional(),
  birthDate: z.string().optional(),
  bloodType: z.enum(BLOOD_TYPES).optional(),
  allergies: z.array(z.string()).optional(),
  conditions: z.array(z.string()).optional(),
  medications: z.array(z.string()).optional(),
  insurance: insuranceSchema.optional(),
  organDonor: z.enum(ORGAN_DONOR_OPTIONS).optional(),
  notes: z.string().optional(),
  /** Contactos públicos en orden de prioridad; el principal va primero si es público. */
  contacts: z.array(emergencyContactSchema).max(MAX_CONTACTS),
  /** Presente solo si hay foto y es pública. La imagen viaja aparte (Storage), no acá. */
  hasPhoto: z.literal(true).optional(),
});

export type PublicProjection = z.output<typeof publicProjectionSchema>;

/**
 * Arma la proyección pública copiando SOLO los campos permitidos (lista blanca).
 * Nunca parte de la ficha completa para borrar campos: un campo nuevo en la ficha
 * queda privado hasta que se agregue aquí explícitamente.
 */
export const toPublicProjection = (
  profile: EmergencyProfile,
  visibility: Visibility,
  { hasPhoto = false }: { hasPhoto?: boolean } = {},
): PublicProjection => {
  const projection: PublicProjection = { contacts: [] };

  if (visibility.displayName) projection.displayName = profile.displayName;
  if (visibility.birthDate && profile.birthDate !== undefined) {
    projection.birthDate = profile.birthDate;
  }
  if (visibility.bloodType) projection.bloodType = profile.bloodType;
  if (visibility.allergies) projection.allergies = [...profile.allergies];
  if (visibility.conditions) projection.conditions = [...profile.conditions];
  if (visibility.medications) projection.medications = [...profile.medications];
  if (visibility.insurance && profile.insurance !== undefined) {
    projection.insurance = { ...profile.insurance };
  }
  if (visibility.organDonor) projection.organDonor = profile.organDonor;
  if (visibility.notes && profile.notes !== undefined) projection.notes = profile.notes;

  const [primary, ...secondary] = profile.contacts;
  if (visibility.primaryContact && primary !== undefined) projection.contacts.push({ ...primary });
  if (visibility.secondaryContacts) projection.contacts.push(...secondary.map((c) => ({ ...c })));

  if (visibility.photo && hasPhoto) projection.hasPhoto = true;

  return projection;
};
