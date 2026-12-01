import { DEFAULT_VISIBILITY } from '@moto-qr/shared';
import { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Text, View } from 'react-native';

import type { RemoteConfig } from '@/config';
import { newCardId } from '@/features/publication/card-id';
import { deleteAllData } from '@/features/publication/delete-all';
import { createPublisher, type CardApi } from '@/features/publication/publisher';
import { usePublication, type OnReconnect } from '@/features/publication/use-publication';
import { PrintableQr, shareViewAsPng, WallpaperQr, type ViewRef } from '@/features/qr/export';
import { buildQrContent, needsReprint, STICKER_TITLE } from '@/features/qr/qr-model';
import { confirm, QrSection } from '@/features/qr/QrSection';
import { useAppState } from '@/state/app-state';
import { Button } from '@/ui/Button';
import { ui } from '@/ui/theme';

import { HomeScreen } from './HomeScreen';

/** Une la ficha, la publicación, el QR y el borrado total en la pantalla de inicio. */
export function HomeContainer({
  config,
  createApi,
  onReconnect,
  onEditProfile,
  onEditVisibility,
  onDeleted,
}: {
  config: RemoteConfig | null;
  createApi: (config: RemoteConfig) => CardApi;
  onReconnect: OnReconnect;
  onEditProfile: () => void;
  onEditVisibility: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const { profile, visibility, photo, storage, clearLocalData } = useAppState();
  const currentVisibility = visibility ?? DEFAULT_VISIBILITY;

  const publisher = useMemo(
    () => (config ? createPublisher({ api: createApi(config), storage, newCardId }) : null),
    [config, createApi, storage],
  );
  const { publication, status, markPrinted, rotate } = usePublication({
    publisher,
    storage,
    profile,
    visibility: currentVisibility,
    photo,
    onReconnect,
  });

  const printRef = useRef<ViewRef>(null);
  const wallpaperRef = useRef<ViewRef>(null);

  const content =
    profile && publication && config
      ? buildQrContent(profile, currentVisibility, publication, config.cardBaseUrl)
      : null;

  const exportImage = async (ref: React.RefObject<ViewRef | null>) => {
    if (!content || !ref.current) return;
    await shareViewAsPng(ref.current, t('qr.exportPrint'));
    await markPrinted(content.printSignature);
  };

  const deleteAll = async () => {
    const ok = await confirm(
      t('danger.deleteTitle'),
      t('danger.deleteMessage'),
      t('danger.deleteConfirm'),
      t('common.cancel'),
    );
    if (!ok) return;
    const result = await deleteAllData({ publisher, clearLocalData });
    if (result === 'remote-failed') {
      Alert.alert(t('danger.deleteErrorTitle'), t('qr.needsConnection'));
      return;
    }
    onDeleted();
  };

  return (
    <>
      <HomeScreen
        profile={profile}
        visibility={currentVisibility}
        photo={photo}
        onEditProfile={onEditProfile}
        onEditVisibility={onEditVisibility}
        footer={
          profile !== null && (
            <Button
              label={t('danger.deleteAll')}
              variant="danger"
              icon="trash"
              onPress={() => void deleteAll()}
            />
          )
        }
      >
        {config === null && profile !== null && (
          <Text style={ui.muted}>{t('qr.notConfigured')}</Text>
        )}
        {content && publication && (
          <QrSection
            content={content}
            status={status}
            reprintNeeded={needsReprint(publication, content.printSignature)}
            onRegenerate={rotate}
            onExportPrint={() => exportImage(printRef)}
            onExportWallpaper={() => exportImage(wallpaperRef)}
          />
        )}
      </HomeScreen>

      {/* Vistas fuera de pantalla que se capturan como imagen al exportar. */}
      {content && (
        <View pointerEvents="none" style={{ position: 'absolute', left: -10_000, top: 0 }}>
          <PrintableQr
            ref={printRef}
            url={content.url}
            lines={content.summaryLines}
            title={STICKER_TITLE}
          />
          <WallpaperQr
            ref={wallpaperRef}
            url={content.url}
            lines={content.summaryLines}
            title={STICKER_TITLE}
          />
        </View>
      )}
    </>
  );
}
