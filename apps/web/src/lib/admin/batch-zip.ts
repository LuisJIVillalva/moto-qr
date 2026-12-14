import JSZip from 'jszip';
import QRCode from 'qrcode';

export const QR_PRINT_OPTIONS = {
  errorCorrectionLevel: 'H' as const,
  margin: 4,
  width: 1024,
  color: {
    dark: '#000000',
    light: '#FFFFFF',
  },
};

export const cardUrlFor = (baseUrl: string, cardId: string): string =>
  `${baseUrl.replace(/\/+$/, '')}/e/${cardId}`;

/** Construye el manifest.csv con `card_id,batch,url`. */
export const buildBatchManifestCsv = (
  batch: string,
  cardIds: readonly string[],
  baseUrl: string,
): string => {
  const lines = ['card_id,batch,url'];
  for (const cardId of cardIds) {
    lines.push(`${cardId},${batch},${cardUrlFor(baseUrl, cardId)}`);
  }
  return `${lines.join('\n')}\n`;
};

const DATA_URL_PREFIX = 'data:image/png;base64,';

/**
 * Empaqueta un lote confirmado en un archivo `.zip` listo para imprenta:
 * - `<card_id>.svg` (vectorial, negro sobre blanco, nivel H, quiet zone)
 * - `<card_id>.png` (1024×1024, negro sobre blanco, nivel H, quiet zone)
 * - `manifest.csv` (`card_id,batch,url`)
 */
export const buildBatchZipBytes = async ({
  batch,
  cardIds,
  baseUrl,
}: {
  batch: string;
  cardIds: readonly string[];
  baseUrl: string;
}): Promise<Uint8Array<ArrayBuffer>> => {
  const zip = new JSZip();
  zip.file('manifest.csv', buildBatchManifestCsv(batch, cardIds, baseUrl));

  for (const cardId of cardIds) {
    const url = cardUrlFor(baseUrl, cardId);
    const svg = await QRCode.toString(url, {
      type: 'svg',
      errorCorrectionLevel: QR_PRINT_OPTIONS.errorCorrectionLevel,
      margin: QR_PRINT_OPTIONS.margin,
      color: QR_PRINT_OPTIONS.color,
    });
    const pngDataUrl = await QRCode.toDataURL(url, QR_PRINT_OPTIONS);
    if (!pngDataUrl.startsWith(DATA_URL_PREFIX)) {
      throw new Error('No se pudo generar el PNG del QR');
    }
    const base64Png = pngDataUrl.slice(DATA_URL_PREFIX.length);
    zip.file(`${cardId}.svg`, svg);
    zip.file(`${cardId}.png`, base64Png, { base64: true });
  }

  return zip.generateAsync({ type: 'uint8array' }) as Promise<Uint8Array<ArrayBuffer>>;
};
