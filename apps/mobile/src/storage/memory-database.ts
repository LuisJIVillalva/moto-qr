import type { KeyValueDatabase } from './app-storage';

/**
 * Base en memoria con el mismo contrato que usa la app sobre expo-sqlite.
 * Solo entiende las sentencias de la tabla `kv`: es para tests.
 */
export const createMemoryDatabase = (): KeyValueDatabase & { rows: Map<string, string> } => {
  const rows = new Map<string, string>();
  return {
    rows,
    execAsync: (sql) => {
      if (sql.startsWith('DELETE FROM kv')) rows.clear();
      return Promise.resolve();
    },
    runAsync: (sql, params) => {
      if (sql.startsWith('INSERT OR REPLACE INTO kv')) {
        const [key, value] = params as [string, string];
        rows.set(key, value);
      } else if (sql.startsWith('DELETE FROM kv WHERE key')) {
        rows.delete(params[0] as string);
      }
      return Promise.resolve();
    },
    getFirstAsync: <T>(_sql: string, params: (string | number)[]) => {
      const value = rows.get(params[0] as string);
      return Promise.resolve(value === undefined ? null : ({ value } as T));
    },
  };
};
