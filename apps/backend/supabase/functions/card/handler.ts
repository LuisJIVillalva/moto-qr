/**
 * Lectura pública de la ficha de emergencia: GET /card/<id>.
 *
 * Lógica pura (sin APIs de Deno) para poder testearla con Jest. `index.ts` la conecta
 * con Supabase y con Deno.serve.
 */

/** Mismo formato que `isValidCardId` de @moto-qr/shared (un test verifica que no diverjan). */
export const CARD_ID_PATTERN = /^[0-9A-Za-z]{22}$/;

export const RATE_LIMIT = { maxRequests: 30, windowSeconds: 60 } as const;

export interface PublicCard {
  payload: Record<string, unknown>;
  updatedAt: string;
}

export interface CardHandlerDeps {
  /** Devuelve la ficha activa o null si no existe o está revocada (indistinguible a propósito). */
  fetchCard: (cardId: string) => Promise<PublicCard | null>;
  /** Registra un pedido para la clave y devuelve true si sigue dentro del límite. */
  hitRateLimit: (key: string) => Promise<boolean>;
}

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

/**
 * IP del cliente. Prefiere la cabecera del CDN (`cf-connecting-ip`); si no está, usa la
 * primera entrada de `x-forwarded-for`. Ver design.md: el rate limiting es básico.
 */
export const clientIp = (headers: Headers): string =>
  headers.get('cf-connecting-ip')?.trim() ??
  headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
  'unknown';

/** La IP es un dato personal: se guarda solo su hash. */
export const hashKey = async (value: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
};

/** Extrae el id de rutas como `/card/<id>` o `/functions/v1/card/<id>`. */
export const cardIdFromPath = (pathname: string): string | undefined => {
  const segments = pathname.split('/').filter(Boolean);
  const index = segments.lastIndexOf('card');
  return index === -1 ? undefined : segments[index + 1];
};

export const createCardHandler =
  ({ fetchCard, hitRateLimit }: CardHandlerDeps) =>
  async (request: Request): Promise<Response> => {
    if (request.method !== 'GET') {
      return json(405, { error: 'method_not_allowed' }, { Allow: 'GET' });
    }

    try {
      const allowed = await hitRateLimit(await hashKey(clientIp(request.headers)));
      if (!allowed) {
        return json(
          429,
          { error: 'too_many_requests' },
          { 'Retry-After': String(RATE_LIMIT.windowSeconds) },
        );
      }

      const cardId = cardIdFromPath(new URL(request.url).pathname);
      if (cardId === undefined || !CARD_ID_PATTERN.test(cardId)) return notAvailable();

      const card = await fetchCard(cardId);
      if (card === null) return notAvailable();

      return json(200, { card: card.payload, updatedAt: card.updatedAt });
    } catch {
      // Sin detalles ni logs con datos: la ficha puede contener información médica.
      return json(500, { error: 'internal_error' });
    }
  };
