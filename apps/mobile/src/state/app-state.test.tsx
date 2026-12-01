import { waitFor } from '@testing-library/react-native';
import { act } from 'react';

import { CONSENT_VERSION } from '@/storage/app-storage';
import { createTestStorage, renderWithState } from '@/test-utils';

import { useAppState } from './app-state';

const PHOTO = { base64: 'QUJD', hash: 'hash-1' };

const setup = async () => {
  const { db, storage } = createTestStorage();
  await storage.saveConsent({ version: CONSENT_VERSION, acceptedAt: '2026-12-01T10:00:00Z' });
  const purgePhotoFiles = jest.fn();
  let state: ReturnType<typeof useAppState> | undefined;
  function Capture() {
    state = useAppState();
    return null;
  }
  await renderWithState(<Capture />, storage, purgePhotoFiles);
  await waitFor(() => {
    expect(state?.status).toBe('ready');
  });
  const current = () => {
    if (!state) throw new Error('sin estado');
    return state;
  };
  return { db, purgePhotoFiles, current };
};

describe('foto en el estado de la app', () => {
  it('guarda la foto cifrada junto con la ficha', async () => {
    const { db, current } = await setup();
    await act(() => current().savePhoto(PHOTO));
    expect(current().photo).toEqual(PHOTO);
    expect(db.rows.has('photo')).toBe(true);
  });

  it('quitar la foto la borra y vacía las copias temporales de imágenes', async () => {
    const { db, purgePhotoFiles, current } = await setup();
    await act(() => current().savePhoto(PHOTO));
    await act(() => current().removePhoto());

    expect(current().photo).toBeNull();
    expect(db.rows.has('photo')).toBe(false);
    expect(purgePhotoFiles).toHaveBeenCalledTimes(1);
  });

  it('el borrado total incluye la foto y las copias temporales', async () => {
    const { db, purgePhotoFiles, current } = await setup();
    await act(() => current().savePhoto(PHOTO));
    await act(() => current().clearLocalData());

    expect(current().photo).toBeNull();
    expect(db.rows.size).toBe(0);
    expect(purgePhotoFiles).toHaveBeenCalledTimes(1);
  });
});
