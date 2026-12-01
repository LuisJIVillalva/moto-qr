import { useTranslation } from 'react-i18next';
import { Alert, Linking, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button } from '@/ui/Button';
import { ui } from '@/ui/theme';

import type { PublishStatus } from '../publication/use-publication';

import { QR_ERROR_CORRECTION, type QrContent } from './qr-model';

/** Pide confirmación con un diálogo nativo antes de una acción destructiva. */
export const confirm = (
  title: string,
  message: string,
  confirmLabel: string,
  cancelLabel: string,
) =>
  new Promise<boolean>((resolve) => {
    Alert.alert(title, message, [
      {
        text: cancelLabel,
        style: 'cancel',
        onPress: () => {
          resolve(false);
        },
      },
      {
        text: confirmLabel,
        style: 'destructive',
        onPress: () => {
          resolve(true);
        },
      },
    ]);
  });

export function QrSection({
  content,
  status,
  reprintNeeded,
  onRegenerate,
  onExportPrint,
  onExportWallpaper,
}: {
  content: QrContent;
  status: PublishStatus;
  reprintNeeded: boolean;
  onRegenerate: () => Promise<void>;
  onExportPrint: () => Promise<void>;
  onExportWallpaper: () => Promise<void>;
}) {
  const { t } = useTranslation();

  const regenerate = async () => {
    const ok = await confirm(
      t('qr.regenerateTitle'),
      t('qr.regenerateMessage'),
      t('qr.regenerateConfirm'),
      t('common.cancel'),
    );
    if (!ok) return;
    try {
      await onRegenerate();
    } catch {
      Alert.alert(t('qr.regenerateErrorTitle'), t('qr.needsConnection'));
    }
  };

  return (
    <View style={ui.card}>
      <Text accessibilityRole="header" style={ui.subtitle}>
        {t('qr.title')}
      </Text>

      <View
        testID="qr-code"
        accessibilityLabel={t('qr.accessibilityLabel')}
        style={{ alignSelf: 'center', backgroundColor: '#ffffff', padding: 16, borderRadius: 16 }}
      >
        <QRCode value={content.url} ecl={QR_ERROR_CORRECTION} size={240} quietZone={8} />
      </View>

      {content.summaryLines.length > 0 && (
        <View testID="vital-summary" style={{ gap: 2 }}>
          <Text style={ui.label}>{t('qr.printedSummary')}</Text>
          {content.summaryLines.map((line) => (
            <Text key={line} style={ui.body}>
              {line}
            </Text>
          ))}
        </View>
      )}

      <Text testID="publish-status" style={ui.muted}>
        {t(`qr.status.${status}`)}
      </Text>
      {content.truncated && <Text style={ui.muted}>{t('qr.truncated')}</Text>}
      {reprintNeeded && (
        <Text accessibilityRole="alert" style={ui.error}>
          {t('qr.reprint')}
        </Text>
      )}

      <Button
        label={t('qr.openCard')}
        icon="open-outline"
        variant="secondary"
        onPress={() => void Linking.openURL(content.url)}
      />
      <Button label={t('qr.exportPrint')} icon="print" onPress={() => void onExportPrint()} />
      <Button
        label={t('qr.exportWallpaper')}
        icon="phone-portrait"
        variant="secondary"
        onPress={() => void onExportWallpaper()}
      />
      <Button
        label={t('qr.regenerate')}
        icon="refresh"
        variant="secondary"
        onPress={() => void regenerate()}
      />
    </View>
  );
}
