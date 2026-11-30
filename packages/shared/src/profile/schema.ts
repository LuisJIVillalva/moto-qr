import { z } from 'zod';

/**
 * Los mensajes de error son claves de i18n: la UI los traduce.
 */
export const ProfileErrors = {
  displayNameRequired: 'profile.displayName.required',
  displayNameTooLong: 'profile.displayName.tooLong',
  birthDateInvalid: 'profile.birthDate.invalid',
  birthDateInFuture: 'profile.birthDate.future',
  phoneInvalid: 'profile.phone.invalid',
  contactNameRequired: 'profile.contact.name.required',
  contactsTooMany: 'profile.contacts.tooMany',
  textTooLong: 'profile.text.tooLong',
  itemRequired: 'profile.item.required',
} as const;

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

export const ORGAN_DONOR_OPTIONS = ['yes', 'no', 'unspecified'] as const;
export type OrganDonor = (typeof ORGAN_DONOR_OPTIONS)[number];

export const MAX_CONTACTS = 3;

/** Junta espacios y saltos de línea: ningún valor puede inyectar líneas en el texto del QR. */
const normalizeText = (value: string): string => value.replace(/\s+/g, ' ').trim();

const text = (max: number) =>
  z
    .string()
    .transform(normalizeText)
    .pipe(z.string().max(max, { error: ProfileErrors.textTooLong }));

const listItem = z
  .string()
  .transform(normalizeText)
  .pipe(
    z
      .string()
      .min(1, { error: ProfileErrors.itemRequired })
      .max(80, { error: ProfileErrors.textTooLong }),
  );

/** Teléfono en E.164 (+ código de país + número). Acepta espacios, guiones y paréntesis al ingresar. */
export const phoneSchema = z
  .string()
  .transform((value) => value.replace(/[\s\-()]/g, ''))
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, { error: ProfileErrors.phoneInvalid }));

const isRealIsoDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

const todayIso = (): string => new Date().toISOString().slice(0, 10);

/** Fecha de nacimiento ISO (AAAA-MM-DD), real y no futura. */
export const birthDateSchema = z
  .string()
  .refine(isRealIsoDate, { error: ProfileErrors.birthDateInvalid })
  .refine((value) => value <= todayIso(), { error: ProfileErrors.birthDateInFuture });

export const emergencyContactSchema = z.object({
  name: z
    .string()
    .transform(normalizeText)
    .pipe(
      z
        .string()
        .min(1, { error: ProfileErrors.contactNameRequired })
        .max(60, { error: ProfileErrors.textTooLong }),
    ),
  relationship: text(40).optional(),
  phone: phoneSchema,
});
export type EmergencyContact = z.infer<typeof emergencyContactSchema>;

export const insuranceSchema = z.object({
  provider: text(80),
  memberNumber: text(40).optional(),
});
export type Insurance = z.infer<typeof insuranceSchema>;

/**
 * Ficha médica de emergencia completa, tal como vive en el dispositivo.
 * Los contactos están ordenados por prioridad: el primero es el principal.
 */
export const emergencyProfileSchema = z.object({
  displayName: z
    .string()
    .transform(normalizeText)
    .pipe(
      z
        .string()
        .min(1, { error: ProfileErrors.displayNameRequired })
        .max(60, { error: ProfileErrors.displayNameTooLong }),
    ),
  birthDate: birthDateSchema.optional(),
  bloodType: z.enum(BLOOD_TYPES),
  allergies: z.array(listItem).max(20).default([]),
  conditions: z.array(listItem).max(20).default([]),
  medications: z.array(listItem).max(20).default([]),
  insurance: insuranceSchema.optional(),
  organDonor: z.enum(ORGAN_DONOR_OPTIONS).default('unspecified'),
  notes: text(500).optional(),
  contacts: z
    .array(emergencyContactSchema)
    .max(MAX_CONTACTS, { error: ProfileErrors.contactsTooMany })
    .default([]),
});

/** Datos tal como llegan del formulario (antes de normalizar). */
export type EmergencyProfileInput = z.input<typeof emergencyProfileSchema>;
/** Ficha validada y normalizada. */
export type EmergencyProfile = z.output<typeof emergencyProfileSchema>;
