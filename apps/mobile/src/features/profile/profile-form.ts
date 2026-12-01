import {
  emergencyProfileSchema,
  type BloodType,
  type EmergencyProfile,
  type OrganDonor,
} from '@moto-qr/shared';
import type { FieldErrors, Resolver } from 'react-hook-form';

/** Valores del formulario: todo texto, como lo edita el usuario. */
export interface ProfileFormValues {
  displayName: string;
  birthDate: string;
  bloodType: BloodType | '';
  allergiesText: string;
  conditionsText: string;
  medicationsText: string;
  insuranceProvider: string;
  insuranceMemberNumber: string;
  organDonor: OrganDonor;
  notes: string;
  contacts: { name: string; relationship: string; phone: string }[];
}

export const BLOOD_TYPE_REQUIRED = 'profile.bloodType.required';

export const emptyProfileForm: ProfileFormValues = {
  displayName: '',
  birthDate: '',
  bloodType: '',
  allergiesText: '',
  conditionsText: '',
  medicationsText: '',
  insuranceProvider: '',
  insuranceMemberNumber: '',
  organDonor: 'unspecified',
  notes: '',
  contacts: [],
};

export const profileToFormValues = (profile: EmergencyProfile): ProfileFormValues => ({
  displayName: profile.displayName,
  birthDate: profile.birthDate ?? '',
  bloodType: profile.bloodType,
  allergiesText: profile.allergies.join('\n'),
  conditionsText: profile.conditions.join('\n'),
  medicationsText: profile.medications.join('\n'),
  insuranceProvider: profile.insurance?.provider ?? '',
  insuranceMemberNumber: profile.insurance?.memberNumber ?? '',
  organDonor: profile.organDonor,
  notes: profile.notes ?? '',
  contacts: profile.contacts.map((c) => ({
    name: c.name,
    relationship: c.relationship ?? '',
    phone: c.phone,
  })),
});

const lines = (text: string): string[] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

const optional = (text: string): string | undefined => (text.trim() === '' ? undefined : text);

/** Convierte el formulario en la entrada del esquema de la ficha. */
export const formValuesToInput = (values: ProfileFormValues): Record<string, unknown> => {
  const insuranceProvider = optional(values.insuranceProvider);
  const insuranceMemberNumber = optional(values.insuranceMemberNumber);
  return {
    displayName: values.displayName,
    birthDate: optional(values.birthDate),
    bloodType: values.bloodType === '' ? undefined : values.bloodType,
    allergies: lines(values.allergiesText),
    conditions: lines(values.conditionsText),
    medications: lines(values.medicationsText),
    insurance:
      insuranceProvider === undefined && insuranceMemberNumber === undefined
        ? undefined
        : { provider: insuranceProvider ?? '', memberNumber: insuranceMemberNumber },
    organDonor: values.organDonor,
    notes: optional(values.notes),
    contacts: values.contacts.map((c) => ({
      name: c.name,
      relationship: optional(c.relationship),
      phone: c.phone,
    })),
  };
};

/** Traduce la ruta de un error del esquema al campo del formulario. */
const formPath = (path: PropertyKey[]): string[] => {
  const [first, second, third] = path.map(String);
  switch (first) {
    case 'allergies':
    case 'conditions':
    case 'medications':
      return [`${first}Text`];
    case 'insurance':
      return [second === 'memberNumber' ? 'insuranceMemberNumber' : 'insuranceProvider'];
    case 'contacts':
      return second === undefined ? ['contacts', 'root'] : ['contacts', second, third ?? 'name'];
    default:
      return [first ?? 'root'];
  }
};

const setError = (errors: Record<string, unknown>, path: string[], message: string): void => {
  let node = errors;
  path.forEach((key, index) => {
    if (index === path.length - 1) {
      // Solo el primer error de cada campo.
      node[key] ??= { type: 'validation', message };
      return;
    }
    node[key] ??= /^\d+$/.test(path[index + 1] ?? '') ? [] : {};
    node = node[key] as Record<string, unknown>;
  });
};

/** Resolver de react-hook-form que valida con el esquema compartido de @moto-qr/shared. */
export const profileFormResolver: Resolver<ProfileFormValues, unknown, EmergencyProfile> = (
  values,
) => {
  const result = emergencyProfileSchema.safeParse(formValuesToInput(values));
  if (result.success) return { values: result.data, errors: {} };

  const errors: Record<string, unknown> = {};
  for (const issue of result.error.issues) {
    const path = formPath(issue.path);
    const message = path[0] === 'bloodType' ? BLOOD_TYPE_REQUIRED : issue.message;
    setError(errors, path, message);
  }
  return { values: {}, errors: errors as FieldErrors<ProfileFormValues> };
};
