import type { Publisher } from './publisher';

/**
 * Borrado total (spec emergency-profile): primero en el servidor, para que el link deje
 * de mostrar datos; recién después en el dispositivo. Si el servidor no responde, no se
 * borra nada local: el usuario puede reintentar con conexión sin perder el control del link.
 */
export const deleteAllData = async ({
  publisher,
  clearLocalData,
}: {
  publisher: Pick<Publisher, 'deleteRemote'> | null;
  clearLocalData: () => Promise<void>;
}): Promise<'deleted' | 'remote-failed'> => {
  try {
    await publisher?.deleteRemote();
  } catch {
    return 'remote-failed';
  }
  await clearLocalData();
  return 'deleted';
};
