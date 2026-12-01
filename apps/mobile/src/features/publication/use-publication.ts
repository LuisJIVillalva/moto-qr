import type { EmergencyProfile, Visibility } from '@moto-qr/shared';

import type { StoredPhoto } from '@/features/photo/photo';
import { useCallback, useEffect, useState } from 'react';

import type { AppStorage, Publication } from '@/storage/app-storage';

import type { Publisher, SyncResult } from './publisher';

export type PublishStatus = SyncResult | 'idle' | 'syncing';

/** Suscripción a cambios de conectividad: llama al callback cuando vuelve la conexión. */
export type OnReconnect = (callback: () => void) => () => void;

/**
 * Mantiene la ficha publicada al día: sincroniza al abrir, al cambiar la ficha o la
 * visibilidad, y cada vez que vuelve la conexión.
 */
export const usePublication = ({
  publisher,
  storage,
  profile,
  visibility,
  photo = null,
  onReconnect,
}: {
  publisher: Publisher | null;
  storage: AppStorage;
  profile: EmergencyProfile | null;
  visibility: Visibility;
  photo?: StoredPhoto | null;
  onReconnect: OnReconnect;
}) => {
  const [publication, setPublication] = useState<Publication | null>(null);
  const [status, setStatus] = useState<PublishStatus>('idle');

  const refresh = useCallback(async () => {
    setPublication(await storage.getPublication());
  }, [storage]);

  const sync = useCallback(async () => {
    if (publisher === null || profile === null) return;
    setStatus('syncing');
    try {
      setStatus(await publisher.sync(profile, visibility, photo));
    } catch {
      // Cualquier falla inesperada deja la publicación pendiente; se reintenta luego.
      setStatus('pending');
    }
    await refresh();
  }, [publisher, profile, visibility, photo, refresh]);

  useEffect(() => {
    void sync();
  }, [sync]);

  useEffect(
    () =>
      onReconnect(() => {
        void sync();
      }),
    [onReconnect, sync],
  );

  /** Marca el QR actual como impreso/exportado (para avisar si queda desactualizado). */
  const markPrinted = useCallback(
    async (qrText: string) => {
      const current = await storage.getPublication();
      if (current === null) return;
      await storage.savePublication({ ...current, printedQrText: qrText });
      await refresh();
    },
    [storage, refresh],
  );

  const rotate = useCallback(async () => {
    if (publisher === null || profile === null) throw new Error('No hay ficha para publicar');
    setPublication(await publisher.rotate(profile, visibility, photo));
    setStatus('published');
  }, [publisher, profile, visibility, photo]);

  return { publication, status, sync, markPrinted, rotate, refresh };
};
