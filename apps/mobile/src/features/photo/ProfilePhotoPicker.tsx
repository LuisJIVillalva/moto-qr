import { useTranslation } from 'react-i18next';
import { Alert, Linking, Text, View } from 'react-native';

import { confirm } from '@/features/qr/QrSection';
import { Button } from '@/ui/Button';
import { ui } from '@/ui/theme';

import { Avatar } from './Avatar';
import type { PhotoSource, PickPhotoResult, StoredPhoto } from './photo';

/** Pregunta de dónde sacar la foto: galería, cámara o cancelar. */
const chooseSource = (title: string, labels: { library: string; camera: string; cancel: string }) =>
  new Promise<PhotoSource | null>((resolve) => {
    Alert.alert(title, undefined, [
      {
        text: labels.library,
        onPress: () => {
          resolve('library');
        },
      },
      {
        text: labels.camera,
        onPress: () => {
          resolve('camera');
        },
      },
      {
        text: labels.cancel,
        style: 'cancel',
        onPress: () => {
          resolve(null);
        },
      },
    ]);
  });

export function ProfilePhotoPicker({
  photo,
  pick,
  onSave,
  onRemove,
}: {
  photo: StoredPhoto | null;
  pick: (source: PhotoSource) => Promise<PickPhotoResult>;
  onSave: (photo: StoredPhoto) => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const { t } = useTranslation();

  const choose = async () => {
    const source = await chooseSource(t('photo.chooseTitle'), {
      library: t('photo.library'),
      camera: t('photo.camera'),
      cancel: t('common.cancel'),
    });
    if (source === null) return;

    const result = await pick(source);
    if (result.status === 'denied') {
      Alert.alert(t('photo.deniedTitle'), t('photo.deniedMessage'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('photo.openSettings'),
          onPress: () => {
            void Linking.openSettings();
          },
        },
      ]);
      return;
    }
    if (result.status === 'ok') await onSave(result.photo);
  };

  const remove = async () => {
    const ok = await confirm(
      t('photo.removeTitle'),
      t('photo.removeMessage'),
      t('photo.removeConfirm'),
      t('common.cancel'),
    );
    if (ok) await onRemove();
  };

  return (
    <View style={[ui.card, { alignItems: 'center' }]}>
      <Avatar photo={photo} size={128} label={photo ? t('photo.yourPhoto') : t('photo.noPhoto')} />
      <Text style={[ui.muted, { textAlign: 'center' }]}>{t('photo.privacyNote')}</Text>
      <View style={{ alignSelf: 'stretch', gap: 10 }}>
        <Button
          label={photo ? t('photo.change') : t('photo.add')}
          icon="camera"
          variant="secondary"
          onPress={() => void choose()}
        />
        {photo && (
          <Button
            label={t('photo.remove')}
            icon="trash"
            variant="danger"
            onPress={() => void remove()}
          />
        )}
      </View>
    </View>
  );
}
