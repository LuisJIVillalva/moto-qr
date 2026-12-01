import {
  buildVitalSummary,
  QR_ERROR_CORRECTION,
  STICKER_TITLE,
  toPublicProjection,
  type EmergencyProfile,
  type Visibility,
} from '@moto-qr/shared';

import type { Publication } from '@/storage/app-storage';

export { QR_ERROR_CORRECTION, STICKER_TITLE };

/** Link público de la ficha: <base>/e/<id>. */
export const cardUrl = (baseUrl: string, cardId: string): string =>
  `${baseUrl.replace(/\/+$/, '')}/e/${cardId}`;

export interface QrContent {
  /** Lo único que va dentro del QR: el link a la ficha (lo abre cualquier cámara). */
  url: string;
  /** Datos vitales que se imprimen como texto junto al QR. */
  summaryLines: string[];
  truncated: boolean;
  /**
   * Todo lo que queda impreso en el sticker (link + texto). Si cambia después de
   * exportar, el sticker impreso quedó desactualizado.
   */
  printSignature: string;
}

export const buildQrContent = (
  profile: EmergencyProfile,
  visibility: Visibility,
  publication: Publication,
  baseUrl: string,
): QrContent => {
  const url = cardUrl(baseUrl, publication.cardId);
  const { lines, truncated } = buildVitalSummary(toPublicProjection(profile, visibility));
  return { url, summaryLines: lines, truncated, printSignature: [url, ...lines].join('\n') };
};

/**
 * El sticker impreso quedó desactualizado si se exportó y lo impreso (link o datos
 * vitales) ya no coincide con lo actual. `printedQrText` guarda esa firma.
 */
export const needsReprint = (publication: Publication, currentSignature: string): boolean =>
  publication.printedQrText !== null && publication.printedQrText !== currentSignature;
