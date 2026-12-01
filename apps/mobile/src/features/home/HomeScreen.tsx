import { publicFields, type EmergencyProfile, type Visibility } from '@moto-qr/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Avatar } from '@/features/photo/Avatar';
import type { StoredPhoto } from '@/features/photo/photo';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { colors, fonts, radius, ui } from '@/ui/theme';

/** Dato vital destacado (spec visual-identity: jerarquía visual de emergencia). */
function VitalTile({ label, value, big = false }: { label: string; value: string; big?: boolean }) {
  return (
    <View
      style={{
        flex: big ? 0 : 1,
        minWidth: big ? 110 : 0,
        backgroundColor: colors.surfaceRaised,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: colors.emergency,
        padding: 12,
        gap: 2,
      }}
    >
      <Text style={[ui.label, { fontSize: 14 }]}>{label}</Text>
      <Text
        style={{
          fontFamily: fonts.displayHeavy,
          color: colors.emergency,
          fontSize: big ? 44 : 22,
          lineHeight: big ? 48 : 26,
        }}
        numberOfLines={big ? 1 : 3}
      >
        {value}
      </Text>
    </View>
  );
}

export function HomeScreen({
  profile,
  visibility,
  photo = null,
  onEditProfile,
  onEditVisibility,
  children,
  footer,
}: {
  profile: EmergencyProfile | null;
  visibility: Visibility;
  photo?: StoredPhoto | null;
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
      <Screen>
        <Text accessibilityRole="header" style={ui.title}>
          {t('home.title')}
        </Text>
        <Text style={ui.body}>{t('home.empty')}</Text>
        <Button label={t('home.create')} icon="add-circle" onPress={onEditProfile} />
      </Screen>
    );
  }

  const fields = publicFields(visibility).map((field) => t(`visibility.fields.${field}`));
  const bloodType =
    profile.bloodType === 'unknown' ? t('profile.bloodTypeUnknown') : profile.bloodType;
  const allergies =
    profile.allergies.length > 0 ? profile.allergies.join(', ') : t('home.noAllergies');

  return (
    <Screen>
      <View style={[ui.card, { flexDirection: 'row', alignItems: 'center', gap: 16 }]}>
        <Avatar photo={photo} size={84} label={photo ? t('photo.yourPhoto') : t('photo.noPhoto')} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[ui.label, { fontSize: 14, color: colors.primary }]}>{t('home.title')}</Text>
          <Text accessibilityRole="header" style={[ui.title, { fontSize: 30 }]} numberOfLines={2}>
            {profile.displayName}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <VitalTile label={t('home.bloodType')} value={bloodType} big />
        <VitalTile label={t('home.allergies')} value={allergies} />
      </View>

      <Text style={ui.muted}>
        {t('home.publicFields')}: {fields.join(', ')}
      </Text>

      {children}

      <Button label={t('home.edit')} icon="create" variant="secondary" onPress={onEditProfile} />
      <Button
        label={t('home.visibility')}
        icon="eye"
        variant="secondary"
        onPress={onEditVisibility}
      />
      {footer}
    </Screen>
  );
}
