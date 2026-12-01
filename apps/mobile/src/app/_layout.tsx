import '@/i18n';

import {
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
  BarlowCondensed_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/barlow-condensed';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { AppStateProvider } from '@/state/app-state';
import { createAppStorage, type AppStorage } from '@/storage/app-storage';
import { openEncryptedDatabase } from '@/storage/encrypted-database';
import { colors, fonts } from '@/ui/theme';

function Loading({ label }: { label: string }) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.background,
      }}
    >
      <ActivityIndicator accessibilityLabel={label} color={colors.primary} size="large" />
    </View>
  );
}

export default function RootLayout() {
  const { t } = useTranslation();
  const [storage, setStorage] = useState<AppStorage | null>(null);
  // Si la fuente no carga (error), la app sigue con la tipografía del sistema.
  const [fontsLoaded, fontError] = useFonts({
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
  });

  useEffect(() => {
    void openEncryptedDatabase().then((db) => {
      setStorage(createAppStorage(db));
    });
  }, []);

  if (storage === null || (!fontsLoaded && !fontError)) {
    return <Loading label={t('common.loading')} />;
  }

  return (
    <AppStateProvider storage={storage}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.primary,
          headerTitleStyle: { fontFamily: fonts.display, fontSize: 24, color: colors.text },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'MotoQR' }} />
        <Stack.Screen name="consent" options={{ title: 'MotoQR', headerBackVisible: false }} />
        <Stack.Screen name="profile" options={{ title: t('profile.title') }} />
        <Stack.Screen name="visibility" options={{ title: t('visibility.title') }} />
      </Stack>
    </AppStateProvider>
  );
}
