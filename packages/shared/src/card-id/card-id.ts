/**
 * Identificador opaco del link de la ficha pública.
 * 22 caracteres base62 ≈ 131 bits de entropía (spec: al menos 128).
 */
export const CARD_ID_LENGTH = 22;
export const BASE62_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

const CARD_ID_PATTERN = new RegExp(`^[0-9A-Za-z]{${String(CARD_ID_LENGTH)}}$`);

/** Fuente de bytes aleatorios criptográficamente seguros. */
export type RandomBytes = (length: number) => Uint8Array;

interface CryptoLike {
  getRandomValues<T extends ArrayBufferView>(array: T): T;
}

const defaultRandomBytes: RandomBytes = (length) => {
  const cryptoApi = (globalThis as unknown as { crypto?: CryptoLike }).crypto;
  if (cryptoApi === undefined) {
    throw new Error('No hay un generador aleatorio seguro (crypto.getRandomValues) disponible');
  }
  return cryptoApi.getRandomValues(new Uint8Array(length));
};

/**
 * Los bytes >= 248 se descartan (rejection sampling): 248 = 62 × 4, así cada símbolo
 * tiene exactamente la misma probabilidad y no hay sesgo de módulo.
 */
const REJECTION_LIMIT = 248;

/** Genera un identificador aleatorio, no secuencial y sin relación con los datos del usuario. */
export const generateCardId = (randomBytes: RandomBytes = defaultRandomBytes): string => {
  let id = '';
  while (id.length < CARD_ID_LENGTH) {
    for (const byte of randomBytes(CARD_ID_LENGTH * 2)) {
      if (byte < REJECTION_LIMIT) {
        id += BASE62_ALPHABET.charAt(byte % 62);
        if (id.length === CARD_ID_LENGTH) break;
      }
    }
  }
  return id;
};

export const isValidCardId = (value: string): boolean => CARD_ID_PATTERN.test(value);
