import NetInfo from '@react-native-community/netinfo';
import { Redirect, router } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { readRemoteConfig, type RemoteConfig } from '@/config';
import { HomeContainer } from '@/features/home/HomeContainer';
import { createSupabaseCardApi } from '@/features/publication/supabase-card-api';
import type { OnReconnect } from '@/features/publication/use-publication';
import { useAppState } from '@/state/app-state';
import { colors } from '@/ui/theme';

/** Llama al callback cada vez que el dispositivo pasa de sin conexión a con conexión. */
const onReconnect: OnReconnect = (callback) => {
  let wasConnected: boolean | null = null;
  return NetInfo.addEventListener((state) => {
    const connected = state.isConnected === true && state.isInternetReachable !== false;
    if (connected && wasConnected === false) callback();
    wasConnected = connected;
  });
};

export default function HomeRoute() {
  const { status, consent, storage } = useAppState();
  const config = useMemo(() => readRemoteConfig(), []);
  const createApi = useCallback(
    (remote: RemoteConfig) => createSupabaseCardApi(remote, storage),
    [storage],
  );

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  // Sin consentimiento no se muestra ni se carga nada.
  if (consent === null) return <Redirect href="/consent" />;

  return (
    <HomeContainer
      config={config}
      createApi={createApi}
      onReconnect={onReconnect}
      onEditProfile={() => {
        router.push('/profile');
      }}
      onEditVisibility={() => {
        router.push('/visibility');
      }}
      onDeleted={() => {
        router.replace('/consent');
      }}
    />
  );
}
