import {
  encodeQrText,
  QR_ERROR_CORRECTION,
  toPublicProjection,
  type EmergencyProfile,
  type Visibility,
} from '@moto-qr/shared';

import type { Publication } from '@/storage/app-storage';

export { QR_ERROR_CORRECTION };

/** Link público de la ficha: <base>/e/<id>. */
export const cardUrl = (baseUrl: string, cardId: string): string =>
  `${baseUrl.replace(/\/+$/, '')}/e/${cardId}`;

export interface QrContent {
  text: string;
  url: string;
  truncated: boolean;
}

/** Texto que va dentro del QR: datos vitales públicos + link a la ficha completa. */
export const buildQrContent = (
  profile: EmergencyProfile,
  visibility: Visibility,
  publication: Publication,
  baseUrl: string,
): QrContent => {
  const url = cardUrl(baseUrl, publication.cardId);
  const { text, truncated } = encodeQrText(toPublicProjection(profile, visibility), url);
  return { text, url, truncated };
};

/**
 * El sticker impreso quedó desactualizado si se imprimió/exportó un QR y su texto ya no
 * coincide con el actual (por ejemplo, se agregó una alergia pública).
 */
export const needsReprint = (publication: Publication, currentText: string): boolean =>
  publication.printedQrText !== null && publication.printedQrText !== currentText;
