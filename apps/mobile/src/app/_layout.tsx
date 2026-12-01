import '@/i18n';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { AppStateProvider } from '@/state/app-state';
import { createAppStorage, type AppStorage } from '@/storage/app-storage';
import { openEncryptedDatabase } from '@/storage/encrypted-database';
import { colors } from '@/ui/theme';

export default function RootLayout() {
  const { t } = useTranslation();
  const [storage, setStorage] = useState<AppStorage | null>(null);

  useEffect(() => {
    void openEncryptedDatabase().then((db) => {
      setStorage(createAppStorage(db));
    });
  }, []);

  if (storage === null) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />
      </View>
    );
  }

  return (
    <AppStateProvider storage={storage}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerTintColor: colors.primary }}>
        <Stack.Screen name="index" options={{ title: t('home.title') }} />
        <Stack.Screen name="consent" options={{ title: 'MotoQR', headerBackVisible: false }} />
        <Stack.Screen name="profile" options={{ title: t('profile.title') }} />
        <Stack.Screen name="visibility" options={{ title: t('visibility.title') }} />
      </Stack>
    </AppStateProvider>
  );
}
