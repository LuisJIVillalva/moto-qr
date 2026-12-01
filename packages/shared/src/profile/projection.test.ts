import { publicProjectionSchema, toPublicProjection } from './projection';
import { emergencyProfileSchema } from './schema';
import {
  DEFAULT_VISIBILITY,
  setFieldVisibility,
  VISIBILITY_FIELDS,
  type Visibility,
  type VisibilityField,
} from './visibility';

const profile = emergencyProfileSchema.parse({
  displayName: 'Juan Pérez',
  birthDate: '1990-05-17',
  bloodType: 'O+',
  allergies: ['Penicilina'],
  conditions: ['Diabetes tipo 1'],
  medications: ['MEDICAMENTO-SECRETO'],
  insurance: { provider: 'PREPAGA-SECRETA', memberNumber: 'AFILIADO-SECRETO' },
  organDonor: 'yes',
  notes: 'NOTA-SECRETA',
  contacts: [
    { name: 'María', relationship: 'esposa', phone: '+5491155550000' },
    { name: 'CONTACTO-SECUNDARIO-SECRETO', phone: '+5491155551111' },
  ],
});

const allPublic = Object.fromEntries(VISIBILITY_FIELDS.map((f) => [f, true])) as Record<
  VisibilityField,
  boolean
>;
const allPrivate = Object.fromEntries(VISIBILITY_FIELDS.map((f) => [f, false])) as Visibility;

describe('toPublicProjection', () => {
  it('con la visibilidad por defecto solo incluye lo vital', () => {
    expect(toPublicProjection(profile, DEFAULT_VISIBILITY)).toEqual({
      displayName: 'Juan Pérez',
      bloodType: 'O+',
      allergies: ['Penicilina'],
      conditions: ['Diabetes tipo 1'],
      contacts: [{ name: 'María', relationship: 'esposa', phone: '+5491155550000' }],
    });
  });

  it('con la visibilidad por defecto no filtra ningún dato privado', () => {
    const serialized = JSON.stringify(toPublicProjection(profile, DEFAULT_VISIBILITY));
    expect(serialized).not.toMatch(/SECRET/);
    expect(serialized).not.toContain('1990-05-17');
  });

  it('marca hasPhoto solo si hay foto y es pública', () => {
    const withPhotoPublic = setFieldVisibility(DEFAULT_VISIBILITY, 'photo', true);
    expect(toPublicProjection(profile, withPhotoPublic, { hasPhoto: true }).hasPhoto).toBe(true);
    expect(toPublicProjection(profile, withPhotoPublic)).not.toHaveProperty('hasPhoto');
    expect(toPublicProjection(profile, DEFAULT_VISIBILITY, { hasPhoto: true })).not.toHaveProperty(
      'hasPhoto',
    );
  });

  it('con todo privado no expone nada', () => {
    expect(toPublicProjection(profile, allPrivate)).toEqual({ contacts: [] });
  });

  it('con todo público incluye todos los contactos en orden', () => {
    const projection = toPublicProjection(profile, allPublic);
    expect(projection.contacts.map((c) => c.name)).toEqual([
      'María',
      'CONTACTO-SECUNDARIO-SECRETO',
    ]);
    expect(projection.insurance).toEqual({
      provider: 'PREPAGA-SECRETA',
      memberNumber: 'AFILIADO-SECRETO',
    });
  });

  type ProfileField = Exclude<VisibilityField, 'primaryContact' | 'secondaryContacts' | 'photo'>;
  const fieldKeys: [ProfileField][] = VISIBILITY_FIELDS.filter(
    (f): f is ProfileField => f !== 'primaryContact' && f !== 'secondaryContacts' && f !== 'photo',
  ).map((f) => [f]);

  it.each(fieldKeys)('si "%s" es privado no aparece aunque el resto sea público', (field) => {
    const projection = toPublicProjection(profile, setFieldVisibility(allPublic, field, false));
    expect(projection).not.toHaveProperty(field);
  });

  it('ocultar el contacto principal deja solo los secundarios públicos', () => {
    const projection = toPublicProjection(
      profile,
      setFieldVisibility(allPublic, 'primaryContact', false),
    );
    expect(projection.contacts.map((c) => c.name)).toEqual(['CONTACTO-SECUNDARIO-SECRETO']);
  });

  it('omite campos opcionales vacíos aunque sean públicos', () => {
    const minimal = emergencyProfileSchema.parse({ displayName: 'Ana', bloodType: 'unknown' });
    const projection = toPublicProjection(minimal, allPublic);
    expect(projection).not.toHaveProperty('birthDate');
    expect(projection).not.toHaveProperty('insurance');
    expect(projection).not.toHaveProperty('notes');
    expect(projection.contacts).toEqual([]);
  });

  it('no comparte referencias con la ficha original', () => {
    const projection = toPublicProjection(profile, allPublic);
    projection.allergies?.push('Agregada');
    const [firstContact] = projection.contacts;
    if (firstContact) firstContact.name = 'Cambiado';
    expect(profile.allergies).toEqual(['Penicilina']);
    expect(profile.contacts[0]?.name).toBe('María');
  });

  it('la proyección generada cumple el esquema público', () => {
    const projection = toPublicProjection(profile, allPublic);
    expect(publicProjectionSchema.parse(projection)).toEqual(projection);
  });
});

describe('publicProjectionSchema', () => {
  it('descarta claves desconocidas recibidas del servidor', () => {
    const parsed = publicProjectionSchema.parse({
      bloodType: 'O+',
      contacts: [],
      extra: '<script>',
    });
    expect(parsed).toEqual({ bloodType: 'O+', contacts: [] });
  });

  it.each([
    ['grupo sanguíneo inexistente', { bloodType: 'Z+', contacts: [] }],
    ['alergias que no son lista', { allergies: 'Penicilina', contacts: [] }],
    ['sin lista de contactos', { bloodType: 'O+' }],
    ['contacto con teléfono inválido', { contacts: [{ name: 'Ana', phone: '123' }] }],
  ])('rechaza %s', (_caso, value) => {
    expect(publicProjectionSchema.safeParse(value).success).toBe(false);
  });
});
