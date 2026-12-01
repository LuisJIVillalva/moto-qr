import {
  DEFAULT_VISIBILITY,
  emergencyProfileSchema,
  visibilitySchema,
  type EmergencyProfile,
  type Visibility,
} from '@moto-qr/shared';
import { z } from 'zod';

/**
 * Subconjunto de la API de expo-sqlite que usa la app. Permite testear el almacenamiento
 * con una base en memoria y cambiar de motor sin tocar el resto del código.
 */
export interface KeyValueDatabase {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: (string | number)[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, params: (string | number)[]): Promise<T | null>;
}

export const CONSENT_VERSION = 1;

const consentSchema = z.object({ version: z.number(), acceptedAt: z.string() });
export type Consent = z.infer<typeof consentSchema>;

/** Estado de la ficha publicada (link y fechas). */
export const publicationSchema = z.object({
  cardId: z.string(),
  /** Última proyección publicada con éxito (JSON), para saber si hay cambios pendientes. */
  publishedProjection: z.string().nullable(),
  publishedAt: z.string().nullable(),
  /** Proyección del último QR impreso/exportado, para avisar si quedó desactualizado. */
  printedQrText: z.string().nullable(),
});
export type Publication = z.infer<typeof publicationSchema>;

const KEYS = {
  consent: 'consent',
  profile: 'profile',
  visibility: 'visibility',
  publication: 'publication',
} as const;

export const SCHEMA_SQL =
  'CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);';

/**
 * Almacenamiento local de la app. Cada valor se valida al leerlo: si algo está corrupto
 * o viene de una versión vieja incompatible, se ignora en vez de romper la app.
 */
export const createAppStorage = (db: KeyValueDatabase) => {
  const read = async <T>(key: string, schema: z.ZodType<T>): Promise<T | null> => {
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [
      key,
    ]);
    if (row === null) return null;
    try {
      const parsed = schema.safeParse(JSON.parse(row.value));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  };

  const write = async (key: string, value: unknown): Promise<void> => {
    await db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [
      key,
      JSON.stringify(value),
    ]);
  };

  return {
    init: () => db.execAsync(SCHEMA_SQL),

    getConsent: () => read(KEYS.consent, consentSchema),
    saveConsent: (consent: Consent) => write(KEYS.consent, consent),

    getProfile: (): Promise<EmergencyProfile | null> => read(KEYS.profile, emergencyProfileSchema),
    saveProfile: (profile: EmergencyProfile) => write(KEYS.profile, profile),

    getVisibility: async (): Promise<Visibility> =>
      (await read(KEYS.visibility, visibilitySchema)) ?? DEFAULT_VISIBILITY,
    saveVisibility: (visibility: Visibility) => write(KEYS.visibility, visibility),

    getPublication: () => read(KEYS.publication, publicationSchema),
    savePublication: (publication: Publication) => write(KEYS.publication, publication),

    /**
     * Almacenamiento clave-valor para la sesión de Supabase (adaptador `auth.storage`).
     * Vive en la base cifrada; `clearAll` también lo borra.
     */
    sessionStorage: {
      getItem: async (key: string): Promise<string | null> =>
        (
          await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [
            `auth:${key}`,
          ])
        )?.value ?? null,
      setItem: async (key: string, value: string): Promise<void> => {
        await db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [
          `auth:${key}`,
          value,
        ]);
      },
      removeItem: async (key: string): Promise<void> => {
        await db.runAsync('DELETE FROM kv WHERE key = ?', [`auth:${key}`]);
      },
    },

    /** Borra todos los datos locales (consentimiento incluido). */
    clearAll: () => db.execAsync('DELETE FROM kv;'),
  };
};

export type AppStorage = ReturnType<typeof createAppStorage>;
