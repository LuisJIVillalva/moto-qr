import type { PublicProjection } from '../profile/projection';
import { byteLength, encodeQrText, QR_HEADER, QR_MAX_BYTES, QR_TRUNCATED_NOTE } from './encode';

const URL = 'https://mqr.ar/e/3fK9xQ2LmP7vR1tZ8bN4cD';

const vital: PublicProjection = {
  displayName: 'Juan Pérez',
  bloodType: 'O+',
  allergies: ['Penicilina'],
  conditions: ['Diabetes tipo 1'],
  contacts: [{ name: 'María', relationship: 'esposa', phone: '+5491155550000' }],
};

const lines = (text: string) => text.split('\n');

describe('encodeQrText', () => {
  it('genera el formato de texto plano esperado', () => {
    expect(encodeQrText(vital, URL)).toEqual({
      truncated: false,
      text: [
        'EMERGENCIA MEDICA - MotoQR',
        'Nombre: Juan Pérez',
        'Sangre: O+',
        'Alergias: Penicilina',
        'Condiciones: Diabetes tipo 1',
        'Contacto: María (esposa) +5491155550000',
        `Ficha completa: ${URL}`,
      ].join('\n'),
    });
  });

  it('muestra "Desconocido" si no se conoce el grupo sanguíneo', () => {
    expect(encodeQrText({ ...vital, bloodType: 'unknown' }, URL).text).toContain(
      'Sangre: Desconocido',
    );
  });

  it('indica que no hay alergias registradas en vez de omitir la línea', () => {
    expect(encodeQrText({ ...vital, allergies: [] }, URL).text).toContain(
      'Alergias: no registradas',
    );
  });

  it('omite condiciones vacías y contactos sin relación', () => {
    const { text } = encodeQrText(
      { ...vital, conditions: [], contacts: [{ name: 'Ana', phone: '+5491155550000' }] },
      URL,
    );
    expect(text).not.toContain('Condiciones');
    expect(text).toContain('Contacto: Ana +5491155550000');
  });

  it('con una proyección vacía solo incluye el encabezado y el link', () => {
    expect(encodeQrText({ contacts: [] }, URL).text).toBe(`${QR_HEADER}\nFicha completa: ${URL}`);
  });

  it('nunca incluye datos que no están en la proyección (campos privados)', () => {
    const { text } = encodeQrText({ bloodType: 'A-', contacts: [] }, URL);
    expect(text).not.toMatch(/Nombre|Alergias|Condiciones|Contacto/);
  });

  it('solo incluye el contacto principal', () => {
    const { text } = encodeQrText(
      {
        ...vital,
        contacts: [
          { name: 'María', phone: '+5491155550000' },
          { name: 'Pedro', phone: '+5491155551111' },
        ],
      },
      URL,
    );
    expect(text).not.toContain('Pedro');
  });

  describe('límite de tamaño', () => {
    const manyAllergies = Array.from({ length: 20 }, (_, i) => `Alergia larga número ${String(i)}`);
    const manyConditions = Array.from({ length: 20 }, (_, i) => `Condición crítica ${String(i)}`);
    const oversized: PublicProjection = {
      ...vital,
      allergies: manyAllergies,
      conditions: manyConditions,
    };

    it('recorta por prioridad, agrega la indicación y no supera el límite', () => {
      const { text, truncated } = encodeQrText(oversized, URL);
      expect(truncated).toBe(true);
      expect(byteLength(text)).toBeLessThanOrEqual(QR_MAX_BYTES);
      expect(text).toContain(QR_TRUNCATED_NOTE);
      expect(text).toContain('Sangre: O+');
      expect(text).toContain('Contacto: María');
      expect(text).toMatch(/Alergias: Alergia larga número 0, .* …/);
      expect(lines(text).at(-1)).toBe(`Ficha completa: ${URL}`);
    });

    it('prioriza alergias y contacto sobre condiciones y nombre', () => {
      const { text } = encodeQrText(oversized, URL);
      // Las alergias ya ocupan casi todo: condiciones y nombre quedan para la ficha web.
      expect(text).not.toContain('Condición crítica 19');
      expect(text).toContain('Contacto: María');
    });

    it('cuenta bytes UTF-8, no caracteres (acentos y emojis ocupan más)', () => {
      const accented = 'ñ'.repeat(60); // 60 caracteres, 120 bytes
      expect(byteLength(accented)).toBe(120);
      const { text } = encodeQrText(
        {
          ...vital,
          displayName: accented,
          allergies: ['á'.repeat(70), 'é'.repeat(70)],
          conditions: ['💊'.repeat(20)],
        },
        URL,
      );
      expect(byteLength(text)).toBeLessThanOrEqual(QR_MAX_BYTES);
    });

    it('nunca supera el límite con datos al máximo permitido', () => {
      const max: PublicProjection = {
        displayName: 'Ñ'.repeat(60),
        bloodType: 'AB-',
        allergies: Array.from({ length: 20 }, () => 'ü'.repeat(80)),
        conditions: Array.from({ length: 20 }, () => 'ó'.repeat(80)),
        contacts: [
          { name: 'Á'.repeat(60), relationship: 'é'.repeat(40), phone: '+549115555000000' },
        ],
      };
      const { text, truncated } = encodeQrText(max, URL);
      expect(truncated).toBe(true);
      expect(byteLength(text)).toBeLessThanOrEqual(QR_MAX_BYTES);
      expect(text).toContain('Sangre: AB-');
    });

    it('acorta el contacto sacando la relación si no entra completo', () => {
      const { text } = encodeQrText(
        {
          bloodType: 'O+',
          allergies: ['x'.repeat(80), 'y'.repeat(80), 'z'.repeat(60)],
          contacts: [{ name: 'María', relationship: 'r'.repeat(40), phone: '+5491155550000' }],
        },
        URL,
      );
      expect(text).toContain('Contacto: María +5491155550000');
    });

    it('falla si la URL sola no entra en el QR', () => {
      expect(() => encodeQrText(vital, `https://mqr.ar/e/${'x'.repeat(400)}`)).toThrow(RangeError);
    });
  });
});
