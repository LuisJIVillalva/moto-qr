/**
 * Tarea 3.1: Row Level Security de public_cards.
 * El dueño escribe solo su fila; nadie más puede leerla, escribirla ni listarla.
 */
import { anonClient, newCardId, newUser, sampleProjection } from './helpers';

describe('public_cards: RLS', () => {
  it('el dueño publica y lee su propia ficha', async () => {
    const owner = await newUser();
    const cardId = newCardId();

    const { error } = await owner.client.rpc('publish_card', {
      p_card_id: cardId,
      p_payload: sampleProjection(),
    });
    expect(error).toBeNull();

    const { data } = await owner.client.from('public_cards').select('card_id, owner, payload');
    expect(data).toEqual([{ card_id: cardId, owner: owner.userId, payload: sampleProjection() }]);
  });

  it('otro usuario no puede leer, sobrescribir, modificar ni borrar la ficha ajena', async () => {
    const owner = await newUser();
    const intruder = await newUser();
    const cardId = newCardId();
    await owner.client.rpc('publish_card', { p_card_id: cardId, p_payload: sampleProjection() });

    const read = await intruder.client.from('public_cards').select('*').eq('card_id', cardId);
    expect(read.data).toEqual([]);

    const overwrite = await intruder.client.rpc('publish_card', {
      p_card_id: cardId,
      p_payload: sampleProjection('A-'),
    });
    expect(overwrite.error).not.toBeNull();

    const update = await intruder.client
      .from('public_cards')
      .update({ payload: { hackeado: true } })
      .eq('card_id', cardId)
      .select();
    expect(update.data ?? []).toEqual([]);

    const remove = await intruder.client
      .from('public_cards')
      .delete()
      .eq('card_id', cardId)
      .select();
    expect(remove.data ?? []).toEqual([]);

    // La ficha del dueño sigue intacta.
    const { data } = await owner.client
      .from('public_cards')
      .select('payload')
      .eq('card_id', cardId);
    expect(data).toEqual([{ payload: sampleProjection() }]);
  });

  it('un usuario solo ve sus propias filas al listar la tabla', async () => {
    const a = await newUser();
    const b = await newUser();
    await a.client.rpc('publish_card', { p_card_id: newCardId(), p_payload: sampleProjection() });
    await b.client.rpc('publish_card', { p_card_id: newCardId(), p_payload: sampleProjection() });

    const { data } = await b.client.from('public_cards').select('owner');
    expect(data?.map((row: { owner: string }) => row.owner)).toEqual([b.userId]);
  });

  it('sin sesión no se puede leer la tabla ni publicar', async () => {
    const anon = anonClient();
    const read = await anon.from('public_cards').select('*');
    expect(read.error).not.toBeNull();

    const publish = await anon.rpc('publish_card', {
      p_card_id: newCardId(),
      p_payload: sampleProjection(),
    });
    expect(publish.error).not.toBeNull();
  });

  it('los usuarios no pueden llamar a las funciones internas de lectura pública ni de rate limit', async () => {
    const user = await newUser();
    const read = await user.client.rpc('get_public_card', { p_card_id: newCardId() });
    expect(read.error).not.toBeNull();

    const limit = await user.client.rpc('hit_rate_limit', {
      p_key: 'x',
      p_limit: 1000,
      p_window_seconds: 60,
    });
    expect(limit.error).not.toBeNull();
  });

  describe('validaciones del servidor', () => {
    it.each([
      ['un id con formato inválido', 'no-es-un-id', sampleProjection()],
      ['un payload que no es un objeto', newCardId(), ['lista']],
      ['un payload de más de 8 KB', newCardId(), { relleno: 'x'.repeat(9000) }],
    ])('rechaza %s', async (_caso, cardId, payload) => {
      const user = await newUser();
      const { error } = await user.client.rpc('publish_card', {
        p_card_id: cardId,
        p_payload: payload,
      });
      expect(error).not.toBeNull();
    });

    it('permite un solo link activo por usuario', async () => {
      const user = await newUser();
      await user.client.rpc('publish_card', {
        p_card_id: newCardId(),
        p_payload: sampleProjection(),
      });
      const second = await user.client.rpc('publish_card', {
        p_card_id: newCardId(),
        p_payload: sampleProjection(),
      });
      expect(second.error).not.toBeNull();
    });

    it('no permite cambiar el id de una ficha', async () => {
      const user = await newUser();
      const cardId = newCardId();
      await user.client.rpc('publish_card', { p_card_id: cardId, p_payload: sampleProjection() });

      const { error } = await user.client
        .from('public_cards')
        .update({ card_id: newCardId() })
        .eq('card_id', cardId);
      expect(error).not.toBeNull();
    });
  });
});
