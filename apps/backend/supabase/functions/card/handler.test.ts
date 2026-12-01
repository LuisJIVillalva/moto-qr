import { isValidCardId } from '@moto-qr/shared';

import {
  CARD_ID_PATTERN,
  cardIdFromPath,
  clientIp,
  createCardHandler,
  hashKey,
  RATE_LIMIT,
  type CardHandlerDeps,
  type PublicCard,
} from './handler';

const VALID_ID = '3fK9xQ2LmP7vR1tZ8bN4cD';
const card: PublicCard = {
  payload: { bloodType: 'O+', contacts: [] },
  updatedAt: '2026-11-30T12:00:00.000Z',
};

const setup = (overrides: Partial<CardHandlerDeps> = {}) => {
  const deps: CardHandlerDeps = {
    fetchCard: jest.fn((id: string) => Promise.resolve(id === VALID_ID ? card : null)),
    hitRateLimit: jest.fn(() => Promise.resolve(true)),
    ...overrides,
  };
  return { deps, handler: createCardHandler(deps) };
};

const get = (path: string, headers: Record<string, string> = {}) =>
  new Request(`http://localhost${path}`, { headers });

const snapshot = async (response: Response) => ({
  status: response.status,
  body: await response.text(),
  headers: Object.fromEntries(response.headers.entries()),
});

describe('createCardHandler', () => {
  it('devuelve la ficha activa con sus cabeceras de privacidad', async () => {
    const { handler } = setup();
    const response = await handler(get(`/card/${VALID_ID}`));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ card: card.payload, updatedAt: card.updatedAt });
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('acepta la ruta completa de Supabase (/functions/v1/card/<id>)', async () => {
    const { handler } = setup();
    expect((await handler(get(`/functions/v1/card/${VALID_ID}`))).status).toBe(200);
  });

  it('responde exactamente igual a id inexistente, revocado e inválido', async () => {
    const { handler, deps } = setup();
    const missing = await snapshot(await handler(get('/card/AAAAAAAAAAAAAAAAAAAAAA')));
    const invalid = await snapshot(await handler(get('/card/no-es-un-id')));
    const empty = await snapshot(await handler(get('/card')));

    expect(missing.status).toBe(404);
    expect(invalid).toEqual(missing);
    expect(empty).toEqual(missing);
    // Un id inválido ni siquiera llega a la base.
    expect(deps.fetchCard).toHaveBeenCalledTimes(1);
  });

  it('responde 429 con Retry-After cuando se supera el límite', async () => {
    const { handler, deps } = setup({ hitRateLimit: jest.fn(() => Promise.resolve(false)) });
    const response = await handler(get(`/card/${VALID_ID}`));

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe(String(RATE_LIMIT.windowSeconds));
    expect(deps.fetchCard).not.toHaveBeenCalled();
  });

  it('cuenta también los pedidos a ids inválidos (contra la enumeración)', async () => {
    const { handler, deps } = setup();
    await handler(get('/card/no-es-un-id'));
    expect(deps.hitRateLimit).toHaveBeenCalledTimes(1);
  });

  it('limita por el hash de la IP, nunca por la IP en claro', async () => {
    const { handler, deps } = setup();
    await handler(get(`/card/${VALID_ID}`, { 'x-forwarded-for': '203.0.113.7' }));
    expect(deps.hitRateLimit).toHaveBeenCalledWith(await hashKey('203.0.113.7'));
  });

  it('rechaza métodos distintos de GET', async () => {
    const { handler } = setup();
    const response = await handler(
      new Request(`http://localhost/card/${VALID_ID}`, { method: 'POST' }),
    );
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('GET');
  });

  it('ante un error interno no expone detalles', async () => {
    const { handler } = setup({
      fetchCard: jest.fn(() => Promise.reject(new Error('detalle interno secreto'))),
    });
    const response = await handler(get(`/card/${VALID_ID}`));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('secreto');
  });
});

describe('clientIp', () => {
  const SECRET = 'secreto-compartido';
  const proxied = (secret: string) =>
    new Headers({
      'x-moto-proxy-secret': secret,
      'x-moto-client-ip': '198.51.100.50',
      'cf-connecting-ip': '192.0.2.1',
    });

  it('confía en la IP reenviada por la ficha web si el secreto coincide', () => {
    expect(clientIp(proxied(SECRET), SECRET)).toBe('198.51.100.50');
  });

  it('ignora la IP reenviada si el secreto no coincide o no está configurado', () => {
    expect(clientIp(proxied('otro-secreto-de-igual-largo'), SECRET)).toBe('192.0.2.1');
    expect(clientIp(proxied('corto'), SECRET)).toBe('192.0.2.1');
    expect(clientIp(proxied(SECRET), undefined)).toBe('192.0.2.1');
  });

  it('el handler usa la IP reenviada para el rate limiting', async () => {
    const hitRateLimit = jest.fn(() => Promise.resolve(true));
    const handler = createCardHandler({
      fetchCard: () => Promise.resolve(null),
      hitRateLimit,
      trustedProxySecret: SECRET,
    });
    await handler(new Request(`http://localhost/card/${VALID_ID}`, { headers: proxied(SECRET) }));
    expect(hitRateLimit).toHaveBeenCalledWith(await hashKey('198.51.100.50'));
  });

  it.each([
    [{ 'cf-connecting-ip': '198.51.100.1', 'x-forwarded-for': '203.0.113.9' }, '198.51.100.1'],
    [{ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }, '203.0.113.9'],
    [{}, 'unknown'],
  ])('con cabeceras %j usa %s', (headers, expected) => {
    expect(clientIp(new Headers(headers))).toBe(expected);
  });
});

describe('hashKey', () => {
  it('genera un SHA-256 hexadecimal estable', async () => {
    const hash = await hashKey('203.0.113.7');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashKey('203.0.113.7')).toBe(hash);
  });
});

describe('cardIdFromPath', () => {
  it.each([
    ['/card/abc', 'abc'],
    ['/functions/v1/card/abc', 'abc'],
    ['/card', undefined],
    ['/otra/abc', undefined],
  ])('%s → %s', (path, expected) => {
    expect(cardIdFromPath(path)).toBe(expected);
  });
});

describe('CARD_ID_PATTERN', () => {
  it.each([VALID_ID, 'a'.repeat(22), '', 'abc', 'a'.repeat(23), `${'a'.repeat(21)}-`])(
    'coincide con isValidCardId de @moto-qr/shared para %j',
    (value) => {
      expect(CARD_ID_PATTERN.test(value)).toBe(isValidCardId(value));
    },
  );
});
