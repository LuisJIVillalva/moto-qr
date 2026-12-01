import 'server-only';

import { isValidCardId, publicProjectionSchema, type PublicProjection } from '@moto-qr/shared';

export type CardResult =
  { status: 'ok'; card: PublicProjection; updatedAt: string } | { status: 'not_available' };

/** Cabeceras que la Edge Function `card` reconoce para el rate limiting por visitante. */
const PROXY_HEADERS = { secret: 'x-moto-proxy-secret', clientIp: 'x-moto-client-ip' } as const;

const NOT_AVAILABLE: CardResult = { status: 'not_available' };

/**
 * Pide la ficha pública a la Edge Function. Inexistente, revocada, inválida o con datos
 * que no cumplen el esquema se tratan igual: "no disponible".
 */
const apiBase = (): string => {
  const baseUrl = process.env.CARD_API_URL;
  if (!baseUrl) throw new Error('Falta la variable de entorno CARD_API_URL');
  return baseUrl;
};

/** Cabeceras para que la Edge Function cuente el rate limiting por visitante. */
const proxyHeaders = (visitorIp?: string): Record<string, string> => {
  const secret = process.env.CARD_PROXY_SECRET;
  return secret && visitorIp
    ? { [PROXY_HEADERS.secret]: secret, [PROXY_HEADERS.clientIp]: visitorIp }
    : {};
};

export const getPublicCard = async (cardId: string, visitorIp?: string): Promise<CardResult> => {
  if (!isValidCardId(cardId)) return NOT_AVAILABLE;

  const response = await fetch(`${apiBase()}/card/${cardId}`, {
    cache: 'no-store',
    headers: proxyHeaders(visitorIp),
  });
  if (response.status === 404) return NOT_AVAILABLE;
  if (!response.ok) throw new Error(`La API de fichas respondió ${String(response.status)}`);

  const body = (await response.json()) as { card?: unknown; updatedAt?: unknown };
  const parsed = publicProjectionSchema.safeParse(body.card);
  if (!parsed.success || typeof body.updatedAt !== 'string') return NOT_AVAILABLE;

  return { status: 'ok', card: parsed.data, updatedAt: body.updatedAt };
};

/**
 * Foto pública de la ficha (JPEG), o null si no existe, es privada o la ficha no está
 * disponible. La Edge Function la sirve sin exponer dónde está guardada.
 */
export const getPublicCardPhoto = async (
  cardId: string,
  visitorIp?: string,
): Promise<ArrayBuffer | null> => {
  if (!isValidCardId(cardId)) return null;

  const response = await fetch(`${apiBase()}/card/${cardId}/photo`, {
    cache: 'no-store',
    headers: proxyHeaders(visitorIp),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`La API de fichas respondió ${String(response.status)}`);
  if (response.headers.get('content-type') !== 'image/jpeg') return null;
  return response.arrayBuffer();
};
