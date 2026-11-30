import type {
  BloodType,
  EmergencyContact,
  EmergencyProfile,
  Insurance,
  OrganDonor,
} from './schema';
import type { Visibility } from './visibility';

/**
 * Parte pública de la ficha: lo único que sale del dispositivo (QR y servidor).
 * Un campo ausente significa que el usuario lo marcó como privado.
 */
export interface PublicProjection {
  displayName?: string;
  birthDate?: string;
  bloodType?: BloodType;
  allergies?: string[];
  conditions?: string[];
  medications?: string[];
  insurance?: Insurance;
  organDonor?: OrganDonor;
  notes?: string;
  /** Contactos públicos en orden de prioridad; el principal va primero si es público. */
  contacts: EmergencyContact[];
}

/**
 * Arma la proyección pública copiando SOLO los campos permitidos (lista blanca).
 * Nunca parte de la ficha completa para borrar campos: un campo nuevo en la ficha
 * queda privado hasta que se agregue aquí explícitamente.
 */
export const toPublicProjection = (
  profile: EmergencyProfile,
  visibility: Visibility,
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

  return projection;
};
