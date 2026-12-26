import { z } from 'zod';

/**
 * Los mensajes de error son claves de i18n: la UI los traduce.
 */
export const ProfileErrors = {
  displayNameRequired: 'profile.displayName.required',
  displayNameTooLong: 'profile.displayName.tooLong',
  bloodTypeRequired: 'profile.bloodType.required',
  insuranceProviderRequired: 'profile.insurance.provider.required',
  birthDateInvalid: 'profile.birthDate.invalid',
  birthDateInFuture: 'profile.birthDate.future',
  phoneInvalid: 'profile.phone.invalid',
  contactNameRequired: 'profile.contact.name.required',
  contactsTooMany: 'profile.contacts.tooMany',
  textTooLong: 'profile.text.tooLong',
  itemRequired: 'profile.item.required',
} as const;

export const BatchErrors = {
  nameInvalid: 'batch.name.invalid',
  countInvalid: 'batch.count.invalid',
} as const;

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

export const ORGAN_DONOR_OPTIONS = ['yes', 'no', 'unspecified'] as const;
export type OrganDonor = (typeof ORGAN_DONOR_OPTIONS)[number];

export const MAX_CONTACTS = 3;
export const MAX_BATCH_SIZE = 200;
export const CONSENT_VERSION = 1;

export const BATCH_NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;

/** Junta espacios y saltos de línea para mantener los valores limpios y acotados. */
const normalizeText = (value: string): string => value.replace(/\s+/g, ' ').trim();

const optionalText = (max: number) =>
  z
    .string()
    .transform(normalizeText)
    .pipe(z.string().max(max, { error: ProfileErrors.textTooLong }))
    .transform((value) => (value.length === 0 ? undefined : value))
    .optional();

const listItem = z
  .string()
  .transform(normalizeText)
  .pipe(
    z
      .string()
      .min(1, { error: ProfileErrors.itemRequired })
      .max(80, { error: ProfileErrors.textTooLong }),
  );

/** Lista opcional de ítems: si está vacía, se omite del payload (minimización). */
const optionalList = z
  .array(listItem)
  .max(20)
  .transform((items) => (items.length === 0 ? undefined : items))
  .optional();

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

const optionalBirthDate = z
  .string()
  .transform((value) => value.trim())
  .transform((value) => (value.length === 0 ? undefined : value))
  .pipe(birthDateSchema.optional())
  .optional();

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
  relationship: optionalText(40),
  phone: phoneSchema,
});
export type EmergencyContact = z.output<typeof emergencyContactSchema>;

const insuranceFields = z.object({
  provider: z
    .string()
    .transform(normalizeText)
    .pipe(z.string().max(80, { error: ProfileErrors.textTooLong })),
  memberNumber: optionalText(40),
});

const minimizeInsurance = (
  ins: z.output<typeof insuranceFields>,
): { provider: string; memberNumber?: string } | undefined => {
  if (ins.provider.length === 0) return undefined;
  return ins.memberNumber !== undefined
    ? { provider: ins.provider, memberNumber: ins.memberNumber }
    : { provider: ins.provider };
};

/** Al cargar datos, un número de afiliado sin obra social es un error: no se descarta en silencio. */
export const insuranceSchema = insuranceFields
  .refine((ins) => ins.provider.length > 0 || ins.memberNumber === undefined, {
    error: ProfileErrors.insuranceProviderRequired,
    path: ['provider'],
  })
  .transform(minimizeInsurance);
export type Insurance = NonNullable<z.output<typeof insuranceSchema>>;

const optionalOrganDonor = z
  .enum(ORGAN_DONOR_OPTIONS)
  .transform((value) => (value === 'unspecified' ? undefined : value))
  .optional();

const displayNameSchema = z
  .string()
  .transform(normalizeText)
  .pipe(
    z
      .string()
      .min(1, { error: ProfileErrors.displayNameRequired })
      .max(60, { error: ProfileErrors.displayNameTooLong }),
  );

const optionalFields = {
  birthDate: optionalBirthDate,
  allergies: optionalList,
  conditions: optionalList,
  medications: optionalList,
  organDonor: optionalOrganDonor,
  notes: optionalText(500),
  contacts: z
    .array(emergencyContactSchema)
    .max(MAX_CONTACTS, { error: ProfileErrors.contactsTooMany })
    .default([]),
  /** Presente solo si el titular subió una foto. La imagen vive en Storage privado. */
  hasPhoto: z.literal(true).optional(),
};

type OptionalCardFields = Omit<EmergencyCard, 'displayName' | 'bloodType'>;

/** Copia solo los campos con datos (minimización). */
const minimizeOptionalFields = (
  card: z.output<z.ZodObject<typeof optionalFields>> & { insurance?: Insurance | undefined },
): OptionalCardFields => {
  const clean: OptionalCardFields = {
    contacts: card.contacts.map((c) =>
      c.relationship !== undefined
        ? { name: c.name, relationship: c.relationship, phone: c.phone }
        : { name: c.name, phone: c.phone },
    ),
  };
  if (card.birthDate !== undefined) clean.birthDate = card.birthDate;
  if (card.allergies !== undefined) clean.allergies = card.allergies;
  if (card.conditions !== undefined) clean.conditions = card.conditions;
  if (card.medications !== undefined) clean.medications = card.medications;
  if (card.insurance !== undefined) clean.insurance = card.insurance;
  if (card.organDonor !== undefined) clean.organDonor = card.organDonor;
  if (card.notes !== undefined) clean.notes = card.notes;
  if (card.hasPhoto === true) clean.hasPhoto = true;
  return clean;
};

/**
 * Ficha médica de emergencia unificada (minimización pura).
 * Solo `displayName` y `bloodType` son obligatorios; cualquier campo opcional vacío
 * se omite para no almacenar ni exponer datos innecesarios en el servidor.
 */
export const emergencyCardSchema = z
  .object({
    ...optionalFields,
    displayName: displayNameSchema,
    bloodType: z.enum(BLOOD_TYPES, { error: ProfileErrors.bloodTypeRequired }),
    insurance: insuranceSchema.optional(),
  })
  .transform((card): EmergencyCard => ({
    displayName: card.displayName,
    bloodType: card.bloodType,
    ...minimizeOptionalFields(card),
  }));

/**
 * Ficha ya guardada, para mostrarla. Las publicadas desde la app Android podían ocultar el
 * nombre o el grupo sanguíneo: se muestran igual, sin esos campos.
 */
export const storedCardSchema = z
  .object({
    ...optionalFields,
    displayName: displayNameSchema.optional(),
    bloodType: z.enum(BLOOD_TYPES).optional(),
    insurance: insuranceFields.transform(minimizeInsurance).optional(),
  })
  .transform((card): StoredCard => {
    const stored: StoredCard = minimizeOptionalFields(card);
    if (card.displayName !== undefined) stored.displayName = card.displayName;
    if (card.bloodType !== undefined) stored.bloodType = card.bloodType;
    return stored;
  });

/** Datos tal como llegan del formulario web (antes de normalizar y minimizar). */
export type EmergencyCardInput = z.input<typeof emergencyCardSchema>;

/** Ficha validada, normalizada y minimizada tal como se guarda y se muestra en `/e/[id]`. */
export interface EmergencyCard {
  displayName: string;
  bloodType: BloodType;
  birthDate?: string;
  allergies?: string[];
  conditions?: string[];
  medications?: string[];
  insurance?: Insurance;
  organDonor?: Exclude<OrganDonor, 'unspecified'>;
  notes?: string;
  contacts: EmergencyContact[];
  hasPhoto?: true;
}

/** Ficha guardada: puede no tener nombre o grupo sanguíneo si viene de la app Android. */
export type StoredCard = Omit<EmergencyCard, 'displayName' | 'bloodType'> &
  Partial<Pick<EmergencyCard, 'displayName' | 'bloodType'>>;

/** Validación compartida para crear un lote de QRs desde `/admin`. */
export const batchRequestSchema = z.object({
  batch: z
    .string()
    .transform((value) => value.trim().toLowerCase())
    .pipe(z.string().regex(BATCH_NAME_PATTERN, { error: BatchErrors.nameInvalid })),
  count: z
    .number({ error: BatchErrors.countInvalid })
    .int({ error: BatchErrors.countInvalid })
    .min(1, { error: BatchErrors.countInvalid })
    .max(MAX_BATCH_SIZE, { error: BatchErrors.countInvalid }),
});

export type BatchRequest = z.output<typeof batchRequestSchema>;
