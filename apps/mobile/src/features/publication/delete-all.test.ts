import { CONSENT_VERSION } from '@/storage/app-storage';
import { emergencyProfileSchema } from '@moto-qr/shared';

import { createTestStorage } from '@/test-utils';

import { deleteAllData } from './delete-all';

const seed = async () => {
  const { db, storage } = createTestStorage();
  await storage.saveConsent({ version: CONSENT_VERSION, acceptedAt: '2026-11-30T10:00:00Z' });
  await storage.saveProfile(emergencyProfileSchema.parse({ displayName: 'Ana', bloodType: 'A-' }));
  await storage.savePublication({
    cardId: 'Abc123Abc123Abc123Abc1',
    publishedProjection: '{}',
    publishedAt: '2026-11-30T10:00:00Z',
    printedQrText: null,
    publishedPhotoHash: null,
  });
  await storage.sessionStorage.setItem('sb-session', '{"token":"x"}');
  return { db, storage };
};

describe('deleteAllData', () => {
  it('borra en el servidor y después todos los datos locales, sesión incluida', async () => {
    const { db, storage } = await seed();
    const deleteRemote = jest.fn(() => Promise.resolve());
    const order: string[] = [];
    deleteRemote.mockImplementation(() => {
      order.push('remoto');
      return Promise.resolve();
    });

    const result = await deleteAllData({
      publisher: { deleteRemote },
      clearLocalData: async () => {
        order.push('local');
        await storage.clearAll();
      },
    });

    expect(result).toBe('deleted');
    expect(order).toEqual(['remoto', 'local']);
    expect(db.rows.size).toBe(0);
  });

  it('si el servidor falla no borra nada local', async () => {
    const { db, storage } = await seed();
    const result = await deleteAllData({
      publisher: { deleteRemote: () => Promise.reject(new Error('sin conexión')) },
      clearLocalData: () => storage.clearAll(),
    });

    expect(result).toBe('remote-failed');
    expect(db.rows.has('profile')).toBe(true);
  });

  it('sin servidor configurado borra solo lo local', async () => {
    const { db, storage } = await seed();
    expect(await deleteAllData({ publisher: null, clearLocalData: () => storage.clearAll() })).toBe(
      'deleted',
    );
    expect(db.rows.size).toBe(0);
  });
});
