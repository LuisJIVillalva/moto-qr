import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';

import type { KeyValueDatabase } from './app-storage';

const DATABASE_NAME = 'motoqr.db';
const KEY_NAME = 'motoqr.database-key';

export interface SecureKeyStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
}

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Devuelve la clave de cifrado de la base (256 bits). La primera vez la genera con un
 * generador seguro y la guarda en el almacén seguro del sistema (Keychain / Keystore).
 */
export const getOrCreateDatabaseKey = async (
  store: SecureKeyStore = {
    getItemAsync: (key) => SecureStore.getItemAsync(key),
    setItemAsync: (key, value) =>
      SecureStore.setItemAsync(key, value, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      }),
  },
  randomBytes: (length: number) => Uint8Array = Crypto.getRandomBytes,
): Promise<string> => {
  const existing = await store.getItemAsync(KEY_NAME);
  if (existing !== null && /^[0-9a-f]{64}$/.test(existing)) return existing;

  const key = toHex(randomBytes(32));
  await store.setItemAsync(KEY_NAME, key);
  return key;
};

/** Abre la base SQLite cifrada con SQLCipher (activado en app.json). */
export const openEncryptedDatabase = async (): Promise<KeyValueDatabase> => {
  const key = await getOrCreateDatabaseKey();
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  // La clave es hexadecimal (generada por nosotros): no hay riesgo de inyección en el PRAGMA.
  await db.execAsync(`PRAGMA key = '${key}';`);
  return db;
};
