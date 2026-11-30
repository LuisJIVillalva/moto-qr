import {
  emergencyProfileSchema,
  MAX_CONTACTS,
  ProfileErrors,
  type EmergencyProfileInput,
} from './schema';

const validInput: EmergencyProfileInput = {
  displayName: 'Juan Pérez',
  bloodType: 'O+',
};

const contact = (n: number) => ({ name: `Contacto ${String(n)}`, phone: '+5491155550000' });

const errorsOf = (input: unknown): string[] => {
  const result = emergencyProfileSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('emergencyProfileSchema', () => {
  describe('ficha válida', () => {
    it('acepta una ficha con solo nombre y grupo sanguíneo y completa los valores por defecto', () => {
      const profile = emergencyProfileSchema.parse(validInput);
      expect(profile).toEqual({
        displayName: 'Juan Pérez',
        bloodType: 'O+',
        allergies: [],
        conditions: [],
        medications: [],
        organDonor: 'unspecified',
        contacts: [],
      });
    });

    it('acepta grupo sanguíneo desconocido', () => {
      expect(emergencyProfileSchema.parse({ ...validInput, bloodType: 'unknown' }).bloodType).toBe(
        'unknown',
      );
    });

    it('acepta una ficha completa', () => {
      const profile = emergencyProfileSchema.parse({
        ...validInput,
        birthDate: '1990-05-17',
        allergies: ['Penicilina'],
        conditions: ['Diabetes tipo 1'],
        medications: ['Insulina'],
        insurance: { provider: 'OSDE', memberNumber: '123' },
        organDonor: 'yes',
        notes: 'Usa lentes de contacto',
        contacts: [{ name: 'María', relationship: 'esposa', phone: '+54 9 11 5555-0000' }],
      });
      expect(profile.contacts[0]?.phone).toBe('+5491155550000');
    });

    it('normaliza espacios y saltos de línea para que no se inyecten líneas en el QR', () => {
      const profile = emergencyProfileSchema.parse({
        ...validInput,
        displayName: '  Juan \n Pérez  ',
        allergies: ['Penicilina\nSangre: AB-'],
      });
      expect(profile.displayName).toBe('Juan Pérez');
      expect(profile.allergies).toEqual(['Penicilina Sangre: AB-']);
    });
  });

  describe('valores inválidos', () => {
    it.each([
      ['nombre vacío', { displayName: '   ' }, ProfileErrors.displayNameRequired],
      ['nombre demasiado largo', { displayName: 'x'.repeat(61) }, ProfileErrors.displayNameTooLong],
      ['fecha con formato inválido', { birthDate: '17/05/1990' }, ProfileErrors.birthDateInvalid],
      ['fecha inexistente', { birthDate: '2023-02-30' }, ProfileErrors.birthDateInvalid],
      ['fecha de nacimiento futura', { birthDate: '2999-01-01' }, ProfileErrors.birthDateInFuture],
      [
        'teléfono sin código de país',
        { contacts: [{ name: 'Ana', phone: '1155550000' }] },
        ProfileErrors.phoneInvalid,
      ],
      [
        'teléfono con letras',
        { contacts: [{ name: 'Ana', phone: '+54911abc0000' }] },
        ProfileErrors.phoneInvalid,
      ],
      [
        'teléfono demasiado corto',
        { contacts: [{ name: 'Ana', phone: '+54911' }] },
        ProfileErrors.phoneInvalid,
      ],
      [
        'contacto sin nombre',
        { contacts: [{ name: ' ', phone: '+5491155550000' }] },
        ProfileErrors.contactNameRequired,
      ],
      ['alergia vacía', { allergies: [''] }, ProfileErrors.itemRequired],
      ['observaciones demasiado largas', { notes: 'x'.repeat(501) }, ProfileErrors.textTooLong],
    ])('rechaza %s', (_caso, override, expectedError) => {
      expect(errorsOf({ ...validInput, ...override })).toContain(expectedError);
    });

    it('rechaza un grupo sanguíneo que no existe', () => {
      expect(emergencyProfileSchema.safeParse({ ...validInput, bloodType: 'C+' }).success).toBe(
        false,
      );
    });

    it('rechaza una ficha sin grupo sanguíneo', () => {
      expect(emergencyProfileSchema.safeParse({ displayName: 'Juan' }).success).toBe(false);
    });
  });

  describe('contactos de emergencia', () => {
    it(`acepta hasta ${String(MAX_CONTACTS)} contactos y conserva el orden de prioridad`, () => {
      const profile = emergencyProfileSchema.parse({
        ...validInput,
        contacts: [contact(1), contact(2), contact(3)],
      });
      expect(profile.contacts.map((c) => c.name)).toEqual([
        'Contacto 1',
        'Contacto 2',
        'Contacto 3',
      ]);
    });

    it(`rechaza más de ${String(MAX_CONTACTS)} contactos`, () => {
      expect(
        errorsOf({ ...validInput, contacts: [contact(1), contact(2), contact(3), contact(4)] }),
      ).toContain(ProfileErrors.contactsTooMany);
    });
  });
});
