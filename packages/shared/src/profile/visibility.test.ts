import {
  DEFAULT_VISIBILITY,
  publicFields,
  setFieldVisibility,
  VISIBILITY_FIELDS,
  visibilitySchema,
} from './visibility';

describe('visibilidad por campo', () => {
  it('una ficha nueva solo expone los campos vitales', () => {
    expect(publicFields(DEFAULT_VISIBILITY)).toEqual([
      'displayName',
      'bloodType',
      'allergies',
      'conditions',
      'primaryContact',
    ]);
  });

  it('la foto es privada por defecto', () => {
    expect(DEFAULT_VISIBILITY.photo).toBe(false);
  });

  it('define un valor por defecto para cada campo', () => {
    expect(Object.keys(DEFAULT_VISIBILITY).sort()).toEqual([...VISIBILITY_FIELDS].sort());
  });

  it('los valores por defecto no se pueden modificar por accidente', () => {
    expect(Object.isFrozen(DEFAULT_VISIBILITY)).toBe(true);
  });

  it('cambia la visibilidad de un campo sin mutar la original', () => {
    const updated = setFieldVisibility(DEFAULT_VISIBILITY, 'insurance', true);
    expect(updated.insurance).toBe(true);
    expect(DEFAULT_VISIBILITY.insurance).toBe(false);
  });

  it('valida una visibilidad guardada', () => {
    expect(visibilitySchema.safeParse(DEFAULT_VISIBILITY).success).toBe(true);
    expect(visibilitySchema.safeParse({ ...DEFAULT_VISIBILITY, notes: 'sí' }).success).toBe(false);
  });

  it('completa con el valor por defecto un campo que no existía en versiones anteriores', () => {
    const { photo: _omitted, ...previousVersion } = { ...DEFAULT_VISIBILITY, insurance: true };
    const parsed = visibilitySchema.parse(previousVersion);
    expect(parsed.photo).toBe(false);
    // Se conservan las elecciones del usuario.
    expect(parsed.insurance).toBe(true);
  });
});
