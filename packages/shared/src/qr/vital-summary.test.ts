import type { PublicProjection } from '../profile/projection';
import {
  buildVitalSummary,
  byteLength,
  VITAL_SUMMARY_MAX_BYTES,
  VITAL_SUMMARY_TRUNCATED_NOTE,
} from './vital-summary';

const vital: PublicProjection = {
  displayName: 'Juan Pérez',
  bloodType: 'O+',
  allergies: ['Penicilina'],
  conditions: ['Diabetes tipo 1'],
  contacts: [{ name: 'María', relationship: 'esposa', phone: '+5491155550000' }],
};

const cost = (lines: string[]) => lines.reduce((total, l) => total + byteLength(l) + 1, 0);

describe('buildVitalSummary', () => {
  it('arma las líneas en orden de lectura: lo vital primero, el nombre al final', () => {
    expect(buildVitalSummary(vital)).toEqual({
      truncated: false,
      lines: [
        'Sangre: O+',
        'Alergias: Penicilina',
        'Condiciones: Diabetes tipo 1',
        'Contacto: María (esposa) +5491155550000',
        'Nombre: Juan Pérez',
      ],
    });
  });

  it('no incluye el link ni ningún texto para el QR', () => {
    expect(buildVitalSummary(vital).lines.join('\n')).not.toMatch(/https?:|Ficha completa/);
  });

  it('muestra "Desconocido" si no se conoce el grupo sanguíneo', () => {
    expect(buildVitalSummary({ ...vital, bloodType: 'unknown' }).lines).toContain(
      'Sangre: Desconocido',
    );
  });

  it('indica que no hay alergias registradas en vez de omitir la línea', () => {
    expect(buildVitalSummary({ ...vital, allergies: [] }).lines).toContain(
      'Alergias: no registradas',
    );
  });

  it('omite condiciones vacías y contactos sin relación', () => {
    const { lines } = buildVitalSummary({
      ...vital,
      conditions: [],
      contacts: [{ name: 'Ana', phone: '+5491155550000' }],
    });
    expect(lines.join('\n')).not.toContain('Condiciones');
    expect(lines).toContain('Contacto: Ana +5491155550000');
  });

  it('con una proyección vacía no imprime ningún dato', () => {
    expect(buildVitalSummary({ contacts: [] })).toEqual({ lines: [], truncated: false });
  });

  it('nunca incluye datos que no están en la proyección (campos privados)', () => {
    const { lines } = buildVitalSummary({ bloodType: 'A-', contacts: [] });
    expect(lines).toEqual(['Sangre: A-']);
  });

  it('solo incluye el contacto principal', () => {
    const { lines } = buildVitalSummary({
      ...vital,
      contacts: [
        { name: 'María', phone: '+5491155550000' },
        { name: 'Pedro', phone: '+5491155551111' },
      ],
    });
    expect(lines.join('\n')).not.toContain('Pedro');
  });

  describe('límite de tamaño', () => {
    const oversized: PublicProjection = {
      ...vital,
      allergies: Array.from({ length: 20 }, (_, i) => `Alergia larga número ${String(i)}`),
      conditions: Array.from({ length: 20 }, (_, i) => `Condición crítica ${String(i)}`),
    };

    it('recorta por prioridad, agrega la indicación y no supera el límite', () => {
      const { lines, truncated } = buildVitalSummary(oversized);
      expect(truncated).toBe(true);
      expect(cost(lines)).toBeLessThanOrEqual(VITAL_SUMMARY_MAX_BYTES);
      expect(lines[0]).toBe('Sangre: O+');
      expect(lines.at(-1)).toBe(VITAL_SUMMARY_TRUNCATED_NOTE);
      expect(lines.join('\n')).toMatch(/Alergias: Alergia larga número 0, .* …/);
    });

    it('prioriza sangre, alergias y contacto sobre condiciones y nombre', () => {
      const { lines } = buildVitalSummary(oversized);
      expect(lines.join('\n')).toContain('Contacto: María');
      expect(lines.join('\n')).not.toContain('Condición crítica 19');
    });

    it('cuenta bytes UTF-8, no caracteres (acentos y emojis ocupan más)', () => {
      expect(byteLength('ñ'.repeat(60))).toBe(120);
      const { lines } = buildVitalSummary({
        ...vital,
        displayName: 'ñ'.repeat(60),
        allergies: ['á'.repeat(70), 'é'.repeat(70)],
        conditions: ['💊'.repeat(20)],
      });
      expect(cost(lines)).toBeLessThanOrEqual(VITAL_SUMMARY_MAX_BYTES);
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
      const { lines, truncated } = buildVitalSummary(max);
      expect(truncated).toBe(true);
      expect(cost(lines)).toBeLessThanOrEqual(VITAL_SUMMARY_MAX_BYTES);
      expect(lines).toContain('Sangre: AB-');
    });

    it('acorta el contacto sacando la relación si no entra completo', () => {
      const { lines } = buildVitalSummary(
        {
          bloodType: 'O+',
          allergies: ['Penicilina', 'Látex'],
          contacts: [{ name: 'María', relationship: 'r'.repeat(40), phone: '+5491155550000' }],
        },
        100,
      );
      expect(lines).toContain('Alergias: Penicilina, Látex');
      expect(lines).toContain('Contacto: María +5491155550000');
    });

    it('respeta un límite personalizado', () => {
      const { lines } = buildVitalSummary(vital, 60);
      expect(cost(lines)).toBeLessThanOrEqual(60);
      expect(lines[0]).toBe('Sangre: O+');
    });
  });
});
