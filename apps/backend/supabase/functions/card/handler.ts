/**
 * Lectura pública de la ficha de emergencia: GET /card/<id> y GET /card/<id>/photo.
 *
 * Lógica pura (sin APIs de Deno) para poder testearla con Jest. `index.ts` la conecta
 * con Supabase y con Deno.serve.
 */

/** Mismo formato que `isValidCardId` de @moto-qr/shared (un test verifica que no diverjan). */
export const CARD_ID_PATTERN = /^[0-9A-Za-z]{22}$/;

export const RATE_LIMIT = { maxRequests: 30, windowSeconds: 60 } as const;

export type PublicCard =
  | { status: 'unclaimed' }
  | {
      status: 'active';
      payload: Record<string, unknown>;
      updatedAt: string;
      /** Dueño de la ficha: solo se usa en el servidor para descargar la foto; nunca se devuelve. */
      owner: string;
    };

export interface CardHandlerDeps {
  /** Devuelve el QR (unclaimed o active), o null si no existe o está revocado (indistinguible). */
  fetchCard: (cardId: string) => Promise<PublicCard | null>;
  /** Registra un pedido para la clave y devuelve true si sigue dentro del límite. */
  hitRateLimit: (key: string) => Promise<boolean>;
  /**
   * Descarga la foto del dueño desde el bucket privado (service_role), o null si no hay.
   * La imagen se sirve desde esta función: nunca se expone la ubicación en Storage, que
   * incluye el id del dueño.
   */
  downloadPhoto?: (owner: string) => Promise<Uint8Array<ArrayBuffer> | null>;
  /**
   * Secreto compartido con el servidor de la ficha web. Si un pedido lo trae, se confía en
   * la IP del visitante que reenvía; si no, se usa la IP de quien llama.
   */
  trustedProxySecret?: string | undefined;
}

/** Cabeceras que usa el servidor de la ficha web para reenviar la IP del visitante. */
export const PROXY_HEADERS = {
  secret: 'x-moto-proxy-secret',
  clientIp: 'x-moto-client-ip',
} as const;

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
} as const;

const json = (status: number, body: unknown, extraHeaders: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, ...extraHeaders } });

/** Misma respuesta para id inválido, inexistente o revocado: no permite enumerar fichas. */
export const notAvailable = (): Response => json(404, { error: 'card_not_available' });

/** Comparación en tiempo constante, para no filtrar el secreto por tiempos de respuesta. */
const safeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

/**
 * IP del visitante.
 * 1. Si el pedido viene del servidor de la ficha web (secreto válido), la IP que reenvía.
 * 2. Si no, la cabecera del CDN (`cf-connecting-ip`) o la primera de `x-forwarded-for`.
 */
export const clientIp = (headers: Headers, trustedProxySecret?: string): string => {
  const secret = headers.get(PROXY_HEADERS.secret);
  const forwarded = headers.get(PROXY_HEADERS.clientIp)?.trim();
  if (trustedProxySecret && secret !== null && forwarded && safeEqual(secret, trustedProxySecret)) {
    return forwarded;
  }
  return (
    headers.get('cf-connecting-ip')?.trim() ??
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  );
};

/** La IP es un dato personal: se guarda solo su hash. */
export const hashKey = async (value: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
};

/** Extrae el id de rutas como `/card/<id>` o `/functions/v1/card/<id>`. */
export const cardIdFromPath = (pathname: string): string | undefined =>
  parseCardPath(pathname).cardId;

/** Rutas: `/card/<id>` (ficha o estado unclaimed) y `/card/<id>/photo` (foto del titular). */
export const parseCardPath = (
  pathname: string,
): { cardId: string | undefined; resource: 'card' | 'photo' | 'unknown' } => {
  const segments = pathname.split('/').filter(Boolean);
  const index = segments.lastIndexOf('card');
  if (index === -1) return { cardId: undefined, resource: 'unknown' };
  const rest = segments.slice(index + 2);
  const resource =
    rest.length === 0 ? 'card' : rest.length === 1 && rest[0] === 'photo' ? 'photo' : 'unknown';
  return { cardId: segments[index + 1], resource };
};

const photoResponse = (bytes: Uint8Array<ArrayBuffer>): Response =>
  new Response(bytes, {
    status: 200,
    headers: {
      ...BASE_HEADERS,
      'Content-Type': 'image/jpeg',
      'Content-Length': String(bytes.byteLength),
    },
  });

export const createCardHandler =
  ({ fetchCard, hitRateLimit, downloadPhoto, trustedProxySecret }: CardHandlerDeps) =>
  async (request: Request): Promise<Response> => {
    if (request.method !== 'GET') {
      return json(405, { error: 'method_not_allowed' }, { Allow: 'GET' });
    }

    try {
      const allowed = await hitRateLimit(
        await hashKey(clientIp(request.headers, trustedProxySecret)),
      );
      if (!allowed) {
        return json(
          429,
          { error: 'too_many_requests' },
          { 'Retry-After': String(RATE_LIMIT.windowSeconds) },
        );
      }

      const { cardId, resource } = parseCardPath(new URL(request.url).pathname);
      if (cardId === undefined || resource === 'unknown' || !CARD_ID_PATTERN.test(cardId)) {
        return notAvailable();
      }

      const card = await fetchCard(cardId);
      if (card === null) return notAvailable();

      if (resource === 'photo') {
        // Solo si la ficha está activa y tiene foto. Si no, la misma respuesta genérica.
        if (card.status !== 'active' || card.payload.hasPhoto !== true || !downloadPhoto) {
          return notAvailable();
        }
        const bytes = await downloadPhoto(card.owner);
        return bytes ? photoResponse(bytes) : notAvailable();
      }

      if (card.status === 'unclaimed') {
        return json(200, { status: 'unclaimed' });
      }

      return json(200, { status: 'active', card: card.payload, updatedAt: card.updatedAt });
    } catch {
      // Sin detalles ni logs con datos: la ficha puede contener información médica.
      return json(500, { error: 'internal_error' });
    }
  };
