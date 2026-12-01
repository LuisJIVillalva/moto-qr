import { DEFAULT_VISIBILITY, emergencyProfileSchema, setFieldVisibility } from '@moto-qr/shared';

import { createAppStorage } from './app-storage';
import { getOrCreateDatabaseKey } from './encrypted-database';
import { createMemoryDatabase } from './memory-database';

const profile = emergencyProfileSchema.parse({
  displayName: 'Juan Pérez',
  bloodType: 'O+',
  allergies: ['Penicilina'],
  contacts: [{ name: 'María', phone: '+5491155550000' }],
});

describe('createAppStorage', () => {
  it('guarda y vuelve a leer la ficha, la visibilidad y el consentimiento', async () => {
    const db = createMemoryDatabase();
    const storage = createAppStorage(db);
    await storage.init();

    await storage.saveConsent({ version: 1, acceptedAt: '2026-11-30T10:00:00Z' });
    await storage.saveProfile(profile);
    await storage.saveVisibility(setFieldVisibility(DEFAULT_VISIBILITY, 'insurance', true));

    // Una instancia nueva sobre la misma base (como al reabrir la app sin conexión).
    const reopened = createAppStorage(db);
    expect(await reopened.getConsent()).toEqual({ version: 1, acceptedAt: '2026-11-30T10:00:00Z' });
    expect(await reopened.getProfile()).toEqual(profile);
    expect((await reopened.getVisibility()).insurance).toBe(true);
  });

  it('sin datos devuelve null y la visibilidad por defecto', async () => {
    const storage = createAppStorage(createMemoryDatabase());
    expect(await storage.getProfile()).toBeNull();
    expect(await storage.getConsent()).toBeNull();
    expect(await storage.getVisibility()).toEqual(DEFAULT_VISIBILITY);
  });

  it('ignora datos corruptos o inválidos en vez de romper la app', async () => {
    const db = createMemoryDatabase();
    db.rows.set('profile', '{no es json');
    db.rows.set('visibility', JSON.stringify({ displayName: 'sí' }));
    const storage = createAppStorage(db);

    expect(await storage.getProfile()).toBeNull();
    expect(await storage.getVisibility()).toEqual(DEFAULT_VISIBILITY);
  });

  it('el borrado total elimina todos los datos locales', async () => {
    const db = createMemoryDatabase();
    const storage = createAppStorage(db);
    await storage.saveProfile(profile);
    await storage.saveConsent({ version: 1, acceptedAt: '2026-11-30T10:00:00Z' });

    await storage.clearAll();
    expect(db.rows.size).toBe(0);
    expect(await storage.getProfile()).toBeNull();
  });
});

describe('getOrCreateDatabaseKey', () => {
  const memoryStore = () => {
    const items = new Map<string, string>();
    return {
      items,
      getItemAsync: (key: string) => Promise.resolve(items.get(key) ?? null),
      setItemAsync: (key: string, value: string) => {
        items.set(key, value);
        return Promise.resolve();
      },
    };
  };

  it('genera una clave de 256 bits y la reutiliza', async () => {
    const store = memoryStore();
    const random = jest.fn((length: number) => new Uint8Array(length).fill(0xab));

    const first = await getOrCreateDatabaseKey(store, random);
    const second = await getOrCreateDatabaseKey(store, random);

    expect(first).toBe('ab'.repeat(32));
    expect(second).toBe(first);
    expect(random).toHaveBeenCalledTimes(1);
  });

  it('regenera la clave si la guardada es inválida', async () => {
    const store = memoryStore();
    store.items.set('motoqr.database-key', "x'; DROP TABLE kv; --");
    const key = await getOrCreateDatabaseKey(store, (n) => new Uint8Array(n).fill(1));
    expect(key).toBe('01'.repeat(32));
  });
});
