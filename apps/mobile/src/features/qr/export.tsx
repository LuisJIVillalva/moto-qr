import * as Sharing from 'expo-sharing';
import { forwardRef, type ComponentRef } from 'react';
import { Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { captureRef } from 'react-native-view-shot';

import { QR_ERROR_CORRECTION } from './qr-model';

export type ViewRef = ComponentRef<typeof View>;

/** Captura una vista como PNG y abre el menú de compartir del sistema. */
export const shareViewAsPng = async (
  view: ViewRef,
  dialogTitle: string,
  size: { width: number; height: number },
): Promise<string> => {
  const uri = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile', ...size });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle, UTI: 'public.png' });
  return uri;
};

/** Sticker para imprimir: QR grande con margen blanco (zona de silencio) y aviso. */
export const PrintableQr = forwardRef<ViewRef, { text: string; title: string }>(
  function PrintableQr({ text, title }, ref) {
    return (
      <View
        ref={ref}
        collapsable={false}
        style={{
          width: 600,
          padding: 48,
          backgroundColor: '#ffffff',
          alignItems: 'center',
          gap: 24,
        }}
      >
        <Text style={{ fontSize: 40, fontWeight: '900', color: '#b00020' }}>{title}</Text>
        <QRCode value={text} ecl={QR_ERROR_CORRECTION} size={504} quietZone={0} />
      </View>
    );
  },
);

/** Fondo de pantalla de bloqueo (formato vertical 9:16). */
export const WallpaperQr = forwardRef<ViewRef, { text: string; title: string }>(
  function WallpaperQr({ text, title }, ref) {
    return (
      <View
        ref={ref}
        collapsable={false}
        style={{
          width: 540,
          height: 960,
          backgroundColor: '#111111',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingBottom: 140,
          gap: 28,
        }}
      >
        <Text style={{ fontSize: 34, fontWeight: '900', color: '#ff5c6c' }}>{title}</Text>
        <View style={{ backgroundColor: '#ffffff', padding: 20, borderRadius: 12 }}>
          <QRCode value={text} ecl={QR_ERROR_CORRECTION} size={360} quietZone={0} />
        </View>
      </View>
    );
  },
);
