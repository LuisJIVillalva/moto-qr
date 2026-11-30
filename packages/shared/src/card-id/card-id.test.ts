import { BASE62_ALPHABET, CARD_ID_LENGTH, generateCardId, isValidCardId } from './card-id';

describe('generateCardId', () => {
  it('tiene al menos 128 bits de entropía', () => {
    expect(CARD_ID_LENGTH * Math.log2(62)).toBeGreaterThanOrEqual(128);
  });

  it('genera 22 caracteres del alfabeto base62', () => {
    const id = generateCardId();
    expect(id).toHaveLength(CARD_ID_LENGTH);
    expect(id).toMatch(/^[0-9A-Za-z]+$/);
    expect(isValidCardId(id)).toBe(true);
  });

  it('no repite identificadores en 10.000 generaciones', () => {
    const ids = new Set(Array.from({ length: 10_000 }, () => generateCardId()));
    expect(ids.size).toBe(10_000);
  });

  it('dos identificadores consecutivos no comparten prefijo predecible', () => {
    const first = generateCardId();
    const second = generateCardId();
    expect(first.slice(0, 8)).not.toBe(second.slice(0, 8));
  });

  it('usa todo el alfabeto (sin símbolos que nunca salen)', () => {
    const seen = new Set(Array.from({ length: 2_000 }, () => generateCardId()).join(''));
    expect(seen.size).toBe(BASE62_ALPHABET.length);
  });

  it('descarta bytes >= 248 para no introducir sesgo de módulo', () => {
    // Primera tanda: solo bytes rechazables; segunda: bytes válidos.
    const batches = [new Uint8Array(44).fill(255), new Uint8Array(44).fill(61)];
    const id = generateCardId(() => batches.shift() ?? new Uint8Array(44));
    expect(id).toBe('z'.repeat(CARD_ID_LENGTH));
  });

  it('falla de forma explícita si no hay generador seguro', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      expect(() => generateCardId()).toThrow(/aleatorio seguro/);
    } finally {
      if (original) Object.defineProperty(globalThis, 'crypto', original);
    }
  });
});

describe('isValidCardId', () => {
  it.each([
    ['vacío', ''],
    ['demasiado corto', 'abc'],
    ['demasiado largo', 'a'.repeat(23)],
    ['con símbolos', `${'a'.repeat(21)}-`],
    ['con intento de path traversal', '../../../etc/passwdxxxx'],
  ])('rechaza un id %s', (_caso, value) => {
    expect(isValidCardId(value)).toBe(false);
  });
});
