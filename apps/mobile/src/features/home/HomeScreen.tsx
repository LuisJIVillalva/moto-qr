import { publicFields, type EmergencyProfile, type Visibility } from '@moto-qr/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { ui } from '@/ui/theme';

export function HomeScreen({
  profile,
  visibility,
  onEditProfile,
  onEditVisibility,
  children,
  footer,
}: {
  profile: EmergencyProfile | null;
  visibility: Visibility;
  onEditProfile: () => void;
  onEditVisibility: () => void;
  /** Sección del QR. */
  children?: ReactNode;
  /** Acciones al final (borrado total). */
  footer?: ReactNode;
}) {
  const { t } = useTranslation();

  if (profile === null) {
    return (
      <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
        <Text style={ui.body}>{t('home.empty')}</Text>
        <Button label={t('home.create')} onPress={onEditProfile} />
      </ScrollView>
    );
  }

  const fields = publicFields(visibility).map((field) => t(`visibility.fields.${field}`));

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <View style={ui.card}>
        <Text style={ui.subtitle}>{profile.displayName}</Text>
        <Text style={ui.body}>
          {t('home.bloodType')}:{' '}
          {profile.bloodType === 'unknown' ? t('profile.bloodTypeUnknown') : profile.bloodType}
        </Text>
        <Text style={ui.muted}>
          {t('home.publicFields')}: {fields.join(', ')}
        </Text>
      </View>
      {children}
      <Button label={t('home.edit')} variant="secondary" onPress={onEditProfile} />
      <Button label={t('home.visibility')} variant="secondary" onPress={onEditVisibility} />
      {footer}
    </ScrollView>
  );
}
