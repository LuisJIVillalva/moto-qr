/**
 * Tarea 2.1: RPCs de lotes (create_qr_batch, list_qr_batches, get_batch_cards)
 * y verificación de operadores (is_admin_email / private.admin_users).
 */
import {
  defaultConsentVersion,
  issueBatch,
  newCardId,
  newUser,
  sampleCard,
  serviceClient,
} from './helpers';

describe('lotes de QRs y administradores (service_role)', () => {
  it('crea un lote, rechaza lote duplicado y calcula contadores sin exponer datos médicos', async () => {
    const { batch, cardIds } = await issueBatch(3);
    const service = serviceClient();

    // Lote duplicado rechazado.
    const dup = await service.rpc('create_qr_batch', {
      p_batch: batch,
      p_card_ids: [newCardId()],
    });
    expect(dup.error).not.toBeNull();

    // Activa 1 y revoca 1 para verificar contadores.
    const userA = await newUser();
    const userB = await newUser();
    await userA.client.rpc('claim_card', {
      p_card_id: cardIds[0],
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    await userB.client.rpc('claim_card', {
      p_card_id: cardIds[1],
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    await userB.client.rpc('delete_my_card');

    const batches = await service.rpc('list_qr_batches');
    expect(batches.error).toBeNull();
    const rows = batches.data as {
      batch: string;
      total: number;
      unclaimed: number;
      active: number;
      revoked: number;
    }[];
    const row = rows.find((r) => r.batch === batch);
    expect(row).toMatchObject({ batch, total: 3, unclaimed: 1, active: 1, revoked: 1 });
    expect(JSON.stringify(row)).not.toContain('Juan');

    const cards = await service.rpc('get_batch_cards', { p_batch: batch });
    expect(cards.error).toBeNull();
    expect((cards.data as { card_id: string }[]).map((c) => c.card_id).sort()).toEqual(
      [...cardIds].sort(),
    );
    expect(JSON.stringify(cards.data)).not.toContain('Juan');
  });

  it('dos pedidos simultáneos con el mismo nombre crean un solo lote', async () => {
    const service = serviceClient();
    const batch = `carrera-${newCardId().toLowerCase()}`;
    const create = () =>
      service.rpc('create_qr_batch', {
        p_batch: batch,
        p_card_ids: Array.from({ length: 50 }, newCardId),
      });
    const results = await Promise.all([create(), create(), create()]);
    expect(results.filter((r) => r.error === null)).toHaveLength(1);

    const cards = await service.rpc('get_batch_cards', { p_batch: batch });
    expect(cards.data).toHaveLength(50);
  });

  it('is_admin_email devuelve false para emails no registrados', async () => {
    const service = serviceClient();
    const res = await service.rpc('is_admin_email', { p_email: 'nadie@example.com' });
    expect(res.error).toBeNull();
    expect(res.data).toBe(false);
  });
});
