/**
 * Tarea 3.4: publicar (upsert), regenerar el link y borrado total.
 * Después de revocar o borrar, la lectura pública no devuelve datos.
 */
import { getCard, newCardId, newUser, sampleProjection } from './helpers';

describe('ciclo de vida de la ficha publicada', () => {
  it('volver a publicar actualiza el contenido y la fecha', async () => {
    const owner = await newUser();
    const cardId = newCardId();
    const first = await owner.client.rpc('publish_card', {
      p_card_id: cardId,
      p_payload: sampleProjection('O+'),
    });
    const second = await owner.client.rpc('publish_card', {
      p_card_id: cardId,
      p_payload: sampleProjection('A-'),
    });

    expect(second.error).toBeNull();
    expect(Date.parse(second.data as string)).toBeGreaterThanOrEqual(
      Date.parse(first.data as string),
    );
    const body = (await (await getCard(cardId)).json()) as { card: { bloodType: string } };
    expect(body.card.bloodType).toBe('A-');
  });

  it('regenerar revoca el link anterior, borra su contenido y activa el nuevo', async () => {
    const owner = await newUser();
    const oldId = newCardId();
    const newId = newCardId();
    await owner.client.rpc('publish_card', { p_card_id: oldId, p_payload: sampleProjection() });

    const { error } = await owner.client.rpc('rotate_card', {
      p_new_card_id: newId,
      p_payload: sampleProjection(),
    });
    expect(error).toBeNull();

    expect((await getCard(oldId)).status).toBe(404);
    expect((await getCard(newId)).status).toBe(200);

    // El link revocado ya no guarda datos.
    const { data } = await owner.client
      .from('public_cards')
      .select('payload, revoked_at')
      .eq('card_id', oldId)
      .single<{ payload: unknown; revoked_at: string | null }>();
    expect(data?.payload).toBeNull();
    expect(data?.revoked_at).not.toBeNull();
  });

  it('un link revocado no se puede volver a publicar', async () => {
    const owner = await newUser();
    const oldId = newCardId();
    await owner.client.rpc('publish_card', { p_card_id: oldId, p_payload: sampleProjection() });
    await owner.client.rpc('rotate_card', {
      p_new_card_id: newCardId(),
      p_payload: sampleProjection(),
    });

    const { error } = await owner.client.rpc('publish_card', {
      p_card_id: oldId,
      p_payload: sampleProjection(),
    });
    expect(error).not.toBeNull();
    expect((await getCard(oldId)).status).toBe(404);
  });

  it('el borrado total elimina todas las fichas del usuario y el link deja de mostrar datos', async () => {
    const owner = await newUser();
    const oldId = newCardId();
    const activeId = newCardId();
    await owner.client.rpc('publish_card', { p_card_id: oldId, p_payload: sampleProjection() });
    await owner.client.rpc('rotate_card', {
      p_new_card_id: activeId,
      p_payload: sampleProjection(),
    });

    const deletion = await owner.client.rpc('delete_my_cards');
    expect(deletion.error).toBeNull();
    expect(deletion.data).toBe(2);

    expect((await getCard(activeId)).status).toBe(404);
    // RLS le muestra al dueño todas sus filas (activas y revocadas): no queda ninguna.
    const remaining = await owner.client.from('public_cards').select('card_id');
    expect(remaining.error).toBeNull();
    expect(remaining.data).toEqual([]);
  });

  it('el borrado total no afecta las fichas de otros usuarios', async () => {
    const owner = await newUser();
    const other = await newUser();
    const otherId = newCardId();
    await other.client.rpc('publish_card', { p_card_id: otherId, p_payload: sampleProjection() });
    await owner.client.rpc('publish_card', {
      p_card_id: newCardId(),
      p_payload: sampleProjection(),
    });

    await owner.client.rpc('delete_my_cards');
    expect((await getCard(otherId)).status).toBe(200);
  });
});
