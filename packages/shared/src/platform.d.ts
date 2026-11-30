/**
 * APIs web estándar que `shared` usa y que existen en Node >= 20, navegadores y
 * React Native (Hermes trae TextEncoder; crypto se completa con expo-crypto).
 * Se declaran a mano en vez de cargar la lib "DOM", para que en `shared` no se pueda
 * usar por error `window`, `document` u otras APIs de navegador.
 */

declare class TextEncoder {
  encode(input?: string): Uint8Array;
}

interface CryptoRandomSource {
  getRandomValues<T extends ArrayBufferView>(array: T): T;
}

// `var` es obligatorio para declarar una propiedad de globalThis.
// eslint-disable-next-line no-var
declare var crypto: CryptoRandomSource | undefined;
