import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { ui } from '@/ui/theme';

/**
 * Aviso de privacidad y descargo médico. Hasta que el usuario acepta no se guarda
 * ningún dato (spec emergency-profile: "Consentimiento antes de cargar datos de salud").
 */
export function ConsentScreen({ onAccept }: { onAccept: () => Promise<void> | void }) {
  const { t } = useTranslation();
  const [rejected, setRejected] = useState(false);

  if (rejected) {
    return (
      <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
        <Text accessibilityRole="header" style={ui.title}>
          {t('consent.rejectedTitle')}
        </Text>
        <Text style={ui.body}>{t('consent.rejectedBody')}</Text>
        <Button
          label={t('consent.readAgain')}
          onPress={() => {
            setRejected(false);
          }}
        />
      </ScrollView>
    );
  }

  const points = t('consent.privacyPoints', { returnObjects: true }) as string[];

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text accessibilityRole="header" style={ui.title}>
        {t('consent.title')}
      </Text>
      <Text style={ui.body}>{t('consent.intro')}</Text>

      <Text accessibilityRole="header" style={ui.subtitle}>
        {t('consent.privacyTitle')}
      </Text>
      {points.map((point) => (
        <Text key={point} style={ui.body}>
          • {point}
        </Text>
      ))}

      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.subtitle}>
          {t('consent.disclaimerTitle')}
        </Text>
        <Text style={ui.body}>{t('consent.disclaimer')}</Text>
      </View>

      <Button label={t('consent.accept')} onPress={() => void onAccept()} />
      <Button
        label={t('consent.reject')}
        variant="secondary"
        onPress={() => {
          setRejected(true);
        }}
      />
    </ScrollView>
  );
}
