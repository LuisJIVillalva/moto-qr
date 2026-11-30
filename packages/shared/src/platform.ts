/**
 * Acceso tipado a las APIs web estándar que usa `shared` (TextEncoder y
 * crypto.getRandomValues). Existen en Node >= 20, navegadores y React Native
 * (Hermes trae TextEncoder; crypto se completa con expo-crypto).
 *
 * Se leen desde `globalThis` con tipos propios en vez de declarar globales o cargar
 * la lib "DOM": así los tipos viajan con los imports, `shared` no puede usar por error
 * `window`/`document`, y no chocan con la lib DOM de quien consuma el paquete.
 */

export interface TextEncoderLike {
  encode(input?: string): Uint8Array;
}

export interface CryptoLike {
  getRandomValues<T extends ArrayBufferView>(array: T): T;
}

interface PlatformGlobals {
  TextEncoder?: new () => TextEncoderLike;
  crypto?: CryptoLike;
}

const platform = (): PlatformGlobals => globalThis as unknown as PlatformGlobals;

export const createTextEncoder = (): TextEncoderLike => {
  const Encoder = platform().TextEncoder;
  if (Encoder === undefined) {
    throw new Error('TextEncoder no está disponible en esta plataforma');
  }
  return new Encoder();
};

export const getCrypto = (): CryptoLike | undefined => platform().crypto;
