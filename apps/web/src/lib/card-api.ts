import 'server-only';

import { emergencyCardSchema, isValidCardId, type EmergencyCard } from '@moto-qr/shared';

export type CardResult =
  | { status: 'active'; card: EmergencyCard; updatedAt: string }
  | { status: 'unclaimed' }
  | { status: 'not_available' };

/** Cabeceras que la Edge Function `card` reconoce para el rate limiting por visitante. */
const PROXY_HEADERS = { secret: 'x-moto-proxy-secret', clientIp: 'x-moto-client-ip' } as const;

const NOT_AVAILABLE: CardResult = { status: 'not_available' };

/**
 * Pide el estado del QR a la Edge Function. Inexistente, revocado, inválido o con datos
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

  const body = (await response.json()) as {
    status?: unknown;
    card?: unknown;
    updatedAt?: unknown;
  };

  if (body.status === 'unclaimed') {
    return { status: 'unclaimed' };
  }

  const parsed = emergencyCardSchema.safeParse(body.card);
  if (!parsed.success || typeof body.updatedAt !== 'string') return NOT_AVAILABLE;

  return { status: 'active', card: parsed.data, updatedAt: body.updatedAt };
};

/**
 * Foto pública de la ficha (JPEG), o null si no existe, no hay foto o la ficha no está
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
