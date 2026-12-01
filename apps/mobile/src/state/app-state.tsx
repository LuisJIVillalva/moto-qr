import type { EmergencyProfile, Visibility } from '@moto-qr/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { purgeTemporaryPhotoFiles, type StoredPhoto } from '@/features/photo/photo';
import { CONSENT_VERSION, type AppStorage, type Consent } from '@/storage/app-storage';

export interface AppState {
  status: 'loading' | 'ready';
  consent: Consent | null;
  profile: EmergencyProfile | null;
  visibility: Visibility | null;
  photo: StoredPhoto | null;
  acceptConsent: () => Promise<void>;
  saveProfile: (profile: EmergencyProfile) => Promise<void>;
  saveVisibility: (visibility: Visibility) => Promise<void>;
  savePhoto: (photo: StoredPhoto) => Promise<void>;
  removePhoto: () => Promise<void>;
  /** Borra todos los datos locales. */
  clearLocalData: () => Promise<void>;
  storage: AppStorage;
}

const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({
  storage,
  children,
  now = () => new Date(),
  purgePhotoFiles = purgeTemporaryPhotoFiles,
}: {
  storage: AppStorage;
  children: ReactNode;
  now?: () => Date;
  /** Borra copias temporales de fotos que hayan quedado en el celular. */
  purgePhotoFiles?: () => void;
}) {
  const [status, setStatus] = useState<AppState['status']>('loading');
  const [consent, setConsent] = useState<Consent | null>(null);
  const [profile, setProfile] = useState<EmergencyProfile | null>(null);
  const [visibility, setVisibility] = useState<Visibility | null>(null);
  const [photo, setPhoto] = useState<StoredPhoto | null>(null);

  useEffect(() => {
    const effect = { cancelled: false };
    void (async () => {
      await storage.init();
      const [storedConsent, storedProfile, storedVisibility, storedPhoto] = await Promise.all([
        storage.getConsent(),
        storage.getProfile(),
        storage.getVisibility(),
        storage.getPhoto(),
      ]);
      if (effect.cancelled) return;
      // Un consentimiento de una versión anterior del aviso no vale: se pide de nuevo.
      setConsent(storedConsent?.version === CONSENT_VERSION ? storedConsent : null);
      setProfile(storedProfile);
      setVisibility(storedVisibility);
      setPhoto(storedPhoto);
      setStatus('ready');
    })();
    return () => {
      effect.cancelled = true;
    };
  }, [storage]);

  const acceptConsent = useCallback(async () => {
    const value = { version: CONSENT_VERSION, acceptedAt: now().toISOString() };
    await storage.saveConsent(value);
    setConsent(value);
  }, [storage, now]);

  const saveProfile = useCallback(
    async (value: EmergencyProfile) => {
      if (consent === null) throw new Error('No se pueden guardar datos sin consentimiento');
      await storage.saveProfile(value);
      setProfile(value);
    },
    [storage, consent],
  );

  const saveVisibility = useCallback(
    async (value: Visibility) => {
      if (consent === null) throw new Error('No se pueden guardar datos sin consentimiento');
      await storage.saveVisibility(value);
      setVisibility(value);
    },
    [storage, consent],
  );

  const savePhoto = useCallback(
    async (value: StoredPhoto) => {
      if (consent === null) throw new Error('No se pueden guardar datos sin consentimiento');
      await storage.savePhoto(value);
      setPhoto(value);
    },
    [storage, consent],
  );

  const removePhoto = useCallback(async () => {
    await storage.removePhoto();
    purgePhotoFiles();
    setPhoto(null);
  }, [storage, purgePhotoFiles]);

  const clearLocalData = useCallback(async () => {
    await storage.clearAll();
    purgePhotoFiles();
    setConsent(null);
    setProfile(null);
    setPhoto(null);
    setVisibility(await storage.getVisibility());
  }, [storage, purgePhotoFiles]);

  const value = useMemo<AppState>(
    () => ({
      status,
      consent,
      profile,
      visibility,
      photo,
      acceptConsent,
      saveProfile,
      saveVisibility,
      savePhoto,
      removePhoto,
      clearLocalData,
      storage,
    }),
    [
      status,
      consent,
      profile,
      visibility,
      photo,
      acceptConsent,
      saveProfile,
      saveVisibility,
      savePhoto,
      removePhoto,
      clearLocalData,
      storage,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export const useAppState = (): AppState => {
  const state = useContext(AppStateContext);
  if (state === null) throw new Error('useAppState debe usarse dentro de AppStateProvider');
  return state;
};
