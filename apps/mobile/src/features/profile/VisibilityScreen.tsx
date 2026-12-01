import { setFieldVisibility, VISIBILITY_FIELDS, type Visibility } from '@moto-qr/shared';
import { useTranslation } from 'react-i18next';
import { Switch, Text, View } from 'react-native';

import { Screen } from '@/ui/Screen';
import { colors, ui } from '@/ui/theme';

/** Un interruptor por campo: encendido = se muestra al escanear el QR. */
export function VisibilityScreen({
  visibility,
  onChange,
}: {
  visibility: Visibility;
  onChange: (visibility: Visibility) => Promise<void> | void;
}) {
  const { t } = useTranslation();

  return (
    <Screen>
      <Text style={ui.body}>{t('visibility.intro')}</Text>
      {VISIBILITY_FIELDS.map((field) => {
        const label = t(`visibility.fields.${field}`);
        return (
          <View key={field} style={[ui.row, { minHeight: 52 }]}>
            <Text style={ui.body}>{label}</Text>
            <Switch
              testID={`visibility.${field}`}
              accessibilityLabel={label}
              value={visibility[field]}
              onValueChange={(isPublic) =>
                void onChange(setFieldVisibility(visibility, field, isPublic))
              }
              trackColor={{ true: colors.primary, false: colors.border }}
            />
          </View>
        );
      })}
    </Screen>
  );
}
