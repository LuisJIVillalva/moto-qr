import {
  BatchErrors,
  batchRequestSchema,
  CONSENT_VERSION,
  emergencyCardSchema,
  MAX_BATCH_SIZE,
  MAX_CONTACTS,
  ProfileErrors,
  storedCardSchema,
  type EmergencyCardInput,
} from './schema';

const validInput: EmergencyCardInput = {
  displayName: 'Juan Pérez',
  bloodType: 'O+',
};

const contact = (n: number) => ({ name: `Contacto ${String(n)}`, phone: '+5491155550000' });

const errorsOf = (input: unknown): string[] => {
  const result = emergencyCardSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('emergencyCardSchema', () => {
  describe('ficha válida y minimización', () => {
    it('acepta solo nombre y grupo sanguíneo y omite campos opcionales vacíos', () => {
      const card = emergencyCardSchema.parse(validInput);
      expect(card).toEqual({
        displayName: 'Juan Pérez',
        bloodType: 'O+',
        contacts: [],
      });
      expect(Object.keys(card).sort()).toEqual(['bloodType', 'contacts', 'displayName']);
      expect(CONSENT_VERSION).toBeGreaterThanOrEqual(1);
    });

    it('omite campos opcionales cuando llegan vacíos o sin especificar', () => {
      const card = emergencyCardSchema.parse({
        ...validInput,
        birthDate: '   ',
        allergies: [],
        conditions: [],
        medications: [],
        insurance: { provider: '   ', memberNumber: '  ' },
        organDonor: 'unspecified',
        notes: '   ',
        contacts: [{ name: 'Ana', relationship: '   ', phone: '+54 9 11 5555-0000' }],
      });
      expect(card).toEqual({
        displayName: 'Juan Pérez',
        bloodType: 'O+',
        contacts: [{ name: 'Ana', phone: '+5491155550000' }],
      });
    });

    it('acepta grupo sanguíneo desconocido', () => {
      expect(emergencyCardSchema.parse({ ...validInput, bloodType: 'unknown' }).bloodType).toBe(
        'unknown',
      );
    });

    it('acepta una ficha completa con foto y normaliza espacios y teléfonos', () => {
      const card = emergencyCardSchema.parse({
        displayName: '  Juan \n Pérez  ',
        bloodType: 'AB-',
        birthDate: '1990-05-17',
        allergies: ['Penicilina\nExtra'],
        conditions: ['Diabetes tipo 1'],
        medications: ['Insulina'],
        insurance: { provider: 'OSDE', memberNumber: '123' },
        organDonor: 'yes',
        notes: 'Usa lentes de contacto',
        contacts: [{ name: 'María', relationship: 'esposa', phone: '+54 9 11 5555-0000' }],
        hasPhoto: true,
      });
      expect(card).toEqual({
        displayName: 'Juan Pérez',
        bloodType: 'AB-',
        birthDate: '1990-05-17',
        allergies: ['Penicilina Extra'],
        conditions: ['Diabetes tipo 1'],
        medications: ['Insulina'],
        insurance: { provider: 'OSDE', memberNumber: '123' },
        organDonor: 'yes',
        notes: 'Usa lentes de contacto',
        contacts: [{ name: 'María', relationship: 'esposa', phone: '+5491155550000' }],
        hasPhoto: true,
      });
    });

    it('conserva cobertura médica sin número de afiliado', () => {
      const card = emergencyCardSchema.parse({
        ...validInput,
        insurance: { provider: 'Swiss Medical', memberNumber: '  ' },
      });
      expect(card.insurance).toEqual({ provider: 'Swiss Medical' });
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
      [
        'número de afiliado sin obra social',
        { insurance: { provider: ' ', memberNumber: '123' } },
        ProfileErrors.insuranceProviderRequired,
      ],
      ['grupo sanguíneo sin elegir', { bloodType: '' }, ProfileErrors.bloodTypeRequired],
      ['alergia vacía', { allergies: [''] }, ProfileErrors.itemRequired],
      ['observaciones demasiado largas', { notes: 'x'.repeat(501) }, ProfileErrors.textTooLong],
    ])('rechaza %s', (_caso, override, expectedError) => {
      expect(errorsOf({ ...validInput, ...override })).toContain(expectedError);
    });

    it('rechaza un grupo sanguíneo que no existe o ausente', () => {
      expect(emergencyCardSchema.safeParse({ ...validInput, bloodType: 'C+' }).success).toBe(false);
      expect(emergencyCardSchema.safeParse({ displayName: 'Juan' }).success).toBe(false);
    });
  });

  describe('contactos de emergencia', () => {
    it(`acepta hasta ${String(MAX_CONTACTS)} contactos y conserva el orden de prioridad`, () => {
      const card = emergencyCardSchema.parse({
        ...validInput,
        contacts: [contact(1), contact(2), contact(3)],
      });
      expect(card.contacts.map((c) => c.name)).toEqual(['Contacto 1', 'Contacto 2', 'Contacto 3']);
    });

    it(`rechaza más de ${String(MAX_CONTACTS)} contactos`, () => {
      expect(
        errorsOf({ ...validInput, contacts: [contact(1), contact(2), contact(3), contact(4)] }),
      ).toContain(ProfileErrors.contactsTooMany);
    });
  });
});

describe('storedCardSchema', () => {
  it('acepta fichas de la app Android con nombre y grupo sanguíneo ocultos', () => {
    expect(storedCardSchema.parse({ allergies: ['Penicilina'], contacts: [contact(1)] })).toEqual({
      allergies: ['Penicilina'],
      contacts: [contact(1)],
    });
  });

  it('conserva todos los campos de una ficha nueva', () => {
    const card = emergencyCardSchema.parse({
      ...validInput,
      insurance: { provider: 'OSDE', memberNumber: '123' },
      hasPhoto: true,
    });
    expect(storedCardSchema.parse(card)).toEqual(card);
  });
});

describe('batchRequestSchema', () => {
  it('normaliza el nombre del lote a minúsculas y acepta cantidades válidas', () => {
    expect(batchRequestSchema.parse({ batch: '  Lote-01_AR  ', count: 50 })).toEqual({
      batch: 'lote-01_ar',
      count: 50,
    });
    expect(batchRequestSchema.parse({ batch: 'a', count: MAX_BATCH_SIZE }).count).toBe(
      MAX_BATCH_SIZE,
    );
  });

  it.each([
    ['nombre vacío', { batch: '   ', count: 10 }, BatchErrors.nameInvalid],
    ['nombre con espacios', { batch: 'lote 01', count: 10 }, BatchErrors.nameInvalid],
    ['nombre con caracteres especiales', { batch: 'lote/01', count: 10 }, BatchErrors.nameInvalid],
    ['cantidad 0', { batch: 'lote-01', count: 0 }, BatchErrors.countInvalid],
    ['cantidad negativa', { batch: 'lote-01', count: -5 }, BatchErrors.countInvalid],
    ['cantidad decimal', { batch: 'lote-01', count: 10.5 }, BatchErrors.countInvalid],
    [
      'cantidad mayor al máximo',
      { batch: 'lote-01', count: MAX_BATCH_SIZE + 1 },
      BatchErrors.countInvalid,
    ],
  ])('rechaza %s', (_caso, input, expectedError) => {
    const result = batchRequestSchema.safeParse(input);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((i) => i.message)).toContain(expectedError);
    }
  });
});
