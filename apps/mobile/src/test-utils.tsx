import '@/i18n';

import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { AppStateProvider } from '@/state/app-state';
import { createAppStorage } from '@/storage/app-storage';
import { createMemoryDatabase } from '@/storage/memory-database';

/** Almacenamiento en memoria listo para tests. */
export const createTestStorage = () => {
  const db = createMemoryDatabase();
  return { db, storage: createAppStorage(db) };
};

/** Renderiza dentro del AppStateProvider con almacenamiento en memoria. */
export const renderWithState = (
  ui: ReactElement,
  storage = createTestStorage().storage,
  purgePhotoFiles: () => void = () => undefined,
) =>
  render(
    <AppStateProvider storage={storage} purgePhotoFiles={purgePhotoFiles}>
      {ui}
    </AppStateProvider>,
  );
