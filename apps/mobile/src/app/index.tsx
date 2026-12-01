import { DEFAULT_VISIBILITY } from '@moto-qr/shared';
import { Redirect, router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { HomeScreen } from '@/features/home/HomeScreen';
import { useAppState } from '@/state/app-state';
import { colors } from '@/ui/theme';

export default function HomeRoute() {
  const { status, consent, profile, visibility } = useAppState();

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
    <HomeScreen
      profile={profile}
      visibility={visibility ?? DEFAULT_VISIBILITY}
      onEditProfile={() => {
        router.push('/profile');
      }}
      onEditVisibility={() => {
        router.push('/visibility');
      }}
    />
  );
}
