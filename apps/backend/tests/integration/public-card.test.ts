/**
 * Tarea 2.2: Edge Function de lectura pública (GET /functions/v1/card/<id>).
 */
import {
  defaultConsentVersion,
  getCard,
  issueUnclaimedCard,
  newCardId,
  newUser,
  randomIp,
  sampleCard,
} from './helpers';

const RATE_LIMIT = 30;

const snapshot = async (response: Response) => ({
  status: response.status,
  body: await response.text(),
});

describe('GET /card/<id>', () => {
  it('devuelve status unclaimed sin datos ni lote para un QR sin activar', async () => {
    const cardId = await issueUnclaimedCard();
    const response = await getCard(cardId);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'unclaimed' });
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('devuelve la ficha activa sin login, con cabeceras de privacidad', async () => {
    const owner = await newUser();
    const cardId = await issueUnclaimedCard();
    await owner.client.rpc('claim_card', {
      p_card_id: cardId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });

    const response = await getCard(cardId);
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      status: string;
      card: unknown;
      updatedAt: string;
    };
    expect(body.status).toBe('active');
    expect(body.card).toEqual(sampleCard());
    expect(Number.isNaN(Date.parse(body.updatedAt))).toBe(false);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('responde igual a un id inexistente, uno revocado y uno inválido', async () => {
    const owner = await newUser();
    const revokedId = await issueUnclaimedCard();
    await owner.client.rpc('claim_card', {
      p_card_id: revokedId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    await owner.client.rpc('delete_my_card');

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
