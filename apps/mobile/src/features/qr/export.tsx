import * as Sharing from 'expo-sharing';
import { forwardRef, type ComponentRef } from 'react';
import { Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { captureRef } from 'react-native-view-shot';

import { QR_ERROR_CORRECTION } from './qr-model';

export type ViewRef = ComponentRef<typeof View>;

/**
 * Captura una vista como PNG y abre el menú de compartir del sistema.
 * No se fuerza ancho ni alto: se captura con la densidad de píxeles del dispositivo,
 * respetando la proporción de la vista (forzar un tamaño deformaba el QR).
 */
export const shareViewAsPng = async (view: ViewRef, dialogTitle: string): Promise<string> => {
  const uri = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle, UTI: 'public.png' });
  return uri;
};

/** Datos vitales impresos (se leen sin internet ni celular). */
function VitalLines({
  lines,
  color,
  fontSize,
}: {
  lines: string[];
  color: string;
  fontSize: number;
}) {
  return (
    <View style={{ alignSelf: 'stretch', gap: 6 }}>
      {lines.map((line) => (
        <Text key={line} style={{ color, fontSize, fontWeight: '700' }}>
          {line}
        </Text>
      ))}
    </View>
  );
}

interface StickerProps {
  /** Contenido del QR: solo el link a la ficha. */
  url: string;
  /** Datos vitales que se imprimen como texto. */
  lines: string[];
  title: string;
}

/**
 * Sticker para imprimir: título, QR (solo el link) con margen blanco y los datos vitales
 * como texto. El QR ocupa {@link STICKER_QR_RATIO} del ancho del sticker.
 */
export const STICKER_WIDTH = 600;
export const STICKER_QR_SIZE = 360;
export const STICKER_QR_RATIO = STICKER_QR_SIZE / STICKER_WIDTH;

export const PrintableQr = forwardRef<ViewRef, StickerProps>(function PrintableQr(
  { url, lines, title },
  ref,
) {
  return (
    <View
      ref={ref}
      testID="printable-sticker"
      collapsable={false}
      style={{
        width: STICKER_WIDTH,
        padding: 36,
        backgroundColor: '#ffffff',
        alignItems: 'center',
        gap: 24,
      }}
    >
      <Text style={{ fontSize: 34, fontWeight: '900', color: '#b00020', textAlign: 'center' }}>
        {title}
      </Text>
      <QRCode value={url} ecl={QR_ERROR_CORRECTION} size={STICKER_QR_SIZE} quietZone={0} />
      <VitalLines lines={lines} color="#111111" fontSize={26} />
    </View>
  );
});

/** Fondo de pantalla de bloqueo (formato vertical 9:16). */
export const WallpaperQr = forwardRef<ViewRef, StickerProps>(function WallpaperQr(
  { url, lines, title },
  ref,
) {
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
        paddingHorizontal: 32,
        paddingBottom: 120,
        gap: 20,
      }}
    >
      <Text style={{ fontSize: 30, fontWeight: '900', color: '#ff5c6c', textAlign: 'center' }}>
        {title}
      </Text>
      <View style={{ backgroundColor: '#ffffff', padding: 16, borderRadius: 12 }}>
        <QRCode value={url} ecl={QR_ERROR_CORRECTION} size={260} quietZone={0} />
      </View>
      <VitalLines lines={lines} color="#f5f5f5" fontSize={20} />
    </View>
  );
});
