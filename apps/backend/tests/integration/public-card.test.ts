/**
 * Tareas 3.2 y 3.3: Edge Function de lectura pública (GET /functions/v1/card/<id>).
 */
import { getCard, newCardId, newUser, randomIp, sampleProjection } from './helpers';

const RATE_LIMIT = 30;

const snapshot = async (response: Response) => ({
  status: response.status,
  body: await response.text(),
});

describe('GET /card/<id>', () => {
  it('devuelve la ficha activa sin login, con cabeceras de privacidad', async () => {
    const owner = await newUser();
    const cardId = newCardId();
    await owner.client.rpc('publish_card', { p_card_id: cardId, p_payload: sampleProjection() });

    const response = await getCard(cardId);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { card: unknown; updatedAt: string };
    expect(body.card).toEqual(sampleProjection());
    expect(Number.isNaN(Date.parse(body.updatedAt))).toBe(false);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('no incluye datos privados de la ficha', async () => {
    const owner = await newUser();
    const cardId = newCardId();
    await owner.client.rpc('publish_card', { p_card_id: cardId, p_payload: sampleProjection() });

    expect(await (await getCard(cardId)).text()).not.toContain('DATO-PRIVADO');
  });

  it('responde igual a un id inexistente, uno revocado y uno inválido', async () => {
    const owner = await newUser();
    const revokedId = newCardId();
    await owner.client.rpc('publish_card', { p_card_id: revokedId, p_payload: sampleProjection() });
    await owner.client.rpc('rotate_card', {
      p_new_card_id: newCardId(),
      p_payload: sampleProjection(),
    });

    const missing = await snapshot(await getCard(newCardId()));
    const revoked = await snapshot(await getCard(revokedId));
    const invalid = await snapshot(await getCard('no-es-un-id'));

    expect(missing).toEqual({ status: 404, body: '{"error":"card_not_available"}' });
    expect(revoked).toEqual(missing);
    expect(invalid).toEqual(missing);
  });

  describe('rate limiting por IP', () => {
    it(`rechaza el pedido ${String(RATE_LIMIT + 1)} de la misma IP dentro de la ventana`, async () => {
      const ip = randomIp();
      const cardId = newCardId();

      for (let i = 0; i < RATE_LIMIT; i++) {
        expect((await getCard(cardId, ip)).status).toBe(404);
      }
      const blocked = await getCard(cardId, ip);
      expect(blocked.status).toBe(429);
      expect(blocked.headers.get('retry-after')).toBe('60');

      // Otra IP no se ve afectada.
      expect((await getCard(cardId, randomIp())).status).toBe(404);
    });
  });
});
