import { emergencyProfileSchema } from '@moto-qr/shared';

import {
  BLOOD_TYPE_REQUIRED,
  emptyProfileForm,
  formValuesToInput,
  profileFormResolver,
  profileToFormValues,
  type ProfileFormValues,
} from './profile-form';

const resolve = async (values: ProfileFormValues) =>
  profileFormResolver(values, undefined, { fields: {}, shouldUseNativeValidation: false });

describe('profile-form', () => {
  it('ida y vuelta: ficha → formulario → ficha', () => {
    const profile = emergencyProfileSchema.parse({
      displayName: 'Juan',
      birthDate: '1990-05-17',
      bloodType: 'O+',
      allergies: ['Penicilina'],
      conditions: ['Asma'],
      medications: ['Salbutamol'],
      insurance: { provider: 'OSDE', memberNumber: '123' },
      organDonor: 'yes',
      notes: 'Lentes de contacto',
      contacts: [{ name: 'María', relationship: 'esposa', phone: '+5491155550000' }],
    });
    expect(emergencyProfileSchema.parse(formValuesToInput(profileToFormValues(profile)))).toEqual(
      profile,
    );
  });

  it('campos opcionales vacíos quedan sin definir', () => {
    expect(
      formValuesToInput({ ...emptyProfileForm, displayName: 'Ana', bloodType: 'A-' }),
    ).toMatchObject({
      birthDate: undefined,
      insurance: undefined,
      notes: undefined,
    });
  });

  it('ubica cada error en su campo del formulario', async () => {
    const { errors } = await resolve({
      ...emptyProfileForm,
      allergiesText: 'x'.repeat(81),
      insuranceMemberNumber: 'y'.repeat(41),
      contacts: [{ name: 'Ana', relationship: '', phone: 'abc' }],
    });

    expect(errors.displayName?.message).toBe('profile.displayName.required');
    expect(errors.bloodType?.message).toBe(BLOOD_TYPE_REQUIRED);
    expect(errors.allergiesText?.message).toBe('profile.text.tooLong');
    expect(errors.insuranceMemberNumber?.message).toBe('profile.text.tooLong');
    expect(errors.contacts?.[0]?.phone?.message).toBe('profile.phone.invalid');
  });

  it('con datos válidos devuelve la ficha normalizada', async () => {
    const { values, errors } = await resolve({
      ...emptyProfileForm,
      displayName: ' Ana ',
      bloodType: 'AB+',
    });
    expect(errors).toEqual({});
    expect(values).toMatchObject({ displayName: 'Ana', bloodType: 'AB+' });
  });
});
