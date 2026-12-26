/**
 * Tarea 2.1: ciclo de vida unclaimed -> active -> revoked, reclamo concurrente,
 * edición (update_my_card), reemplazo atómico (replace_card) y borrado total (delete_my_card).
 */
import {
  defaultConsentVersion,
  getCard,
  issueUnclaimedCard,
  newCardId,
  newUser,
  sampleCard,
  serviceClient,
} from './helpers';

describe('ciclo de vida del QR pre-generado', () => {
  it('reclamo concurrente sobre el mismo QR unclaimed: solo gana una cuenta', async () => {
    const cardId = await issueUnclaimedCard();
    const userA = await newUser();
    const userB = await newUser();

    const [resA, resB] = await Promise.all([
      userA.client.rpc('claim_card', {
        p_card_id: cardId,
        p_payload: sampleCard('O+'),
        p_consent_version: defaultConsentVersion,
      }),
      userB.client.rpc('claim_card', {
        p_card_id: cardId,
        p_payload: sampleCard('A-'),
        p_consent_version: defaultConsentVersion,
      }),
    ]);

    const succeeded = [resA, resB].filter((r) => r.error === null);
    const failed = [resA, resB].filter((r) => r.error !== null);
    expect(succeeded).toHaveLength(1);
    expect(failed).toHaveLength(1);
  });

  it('update_my_card actualiza el contenido y la fecha del QR activo', async () => {
    const owner = await newUser();
    const cardId = await issueUnclaimedCard();
    const first = await owner.client.rpc('claim_card', {
      p_card_id: cardId,
      p_payload: sampleCard('O+'),
      p_consent_version: defaultConsentVersion,
    });
    const second = await owner.client.rpc('update_my_card', {
      p_payload: sampleCard('A-'),
    });

    expect(second.error).toBeNull();
    expect(Date.parse(second.data as string)).toBeGreaterThanOrEqual(
      Date.parse(first.data as string),
    );
    const body = (await (await getCard(cardId)).json()) as {
      status: string;
      card: { bloodType: string };
    };
    expect(body.status).toBe('active');
    expect(body.card.bloodType).toBe('A-');
  });

  it('replace_card revoca el sticker anterior, borra su contenido y activa el nuevo conservando datos', async () => {
    const owner = await newUser();
    const oldId = await issueUnclaimedCard();
    const newId = await issueUnclaimedCard();
    await owner.client.rpc('claim_card', {
      p_card_id: oldId,
      p_payload: sampleCard('O+'),
      p_consent_version: defaultConsentVersion,
    });

    const { error } = await owner.client.rpc('replace_card', { p_new_card_id: newId });
    expect(error).toBeNull();

    expect((await getCard(oldId)).status).toBe(404);
    const activeRes = await getCard(newId);
    expect(activeRes.status).toBe(200);
    expect(((await activeRes.json()) as { card: unknown }).card).toEqual(sampleCard('O+'));

    const { data } = await owner.client
      .from('public_cards')
      .select('status, payload, revoked_at')
      .eq('card_id', oldId)
      .single<{ status: string; payload: unknown; revoked_at: string | null }>();
    expect(data?.status).toBe('revoked');
    expect(data?.payload).toBeNull();
    expect(data?.revoked_at).not.toBeNull();
  });

  it('un QR revocado no puede reactivarse ni reclamarse de nuevo', async () => {
    const owner = await newUser();
    const other = await newUser();
    const oldId = await issueUnclaimedCard();
    await owner.client.rpc('claim_card', {
      p_card_id: oldId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    await owner.client.rpc('delete_my_card');

    expect(
      (
        await other.client.rpc('claim_card', {
          p_card_id: oldId,
          p_payload: sampleCard(),
          p_consent_version: defaultConsentVersion,
        })
      ).error,
    ).not.toBeNull();
    expect((await getCard(oldId)).status).toBe(404);
  });

  it('delete_my_card revoca el QR activo sin afectar las fichas de otros usuarios', async () => {
    const owner = await newUser();
    const other = await newUser();
    const ownerId = await issueUnclaimedCard();
    const otherId = await issueUnclaimedCard();

    await owner.client.rpc('claim_card', {
      p_card_id: ownerId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    await other.client.rpc('claim_card', {
      p_card_id: otherId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });

    const deletion = await owner.client.rpc('delete_my_card');
    expect(deletion.error).toBeNull();
    expect(deletion.data).toBe(true);

    expect((await getCard(ownerId)).status).toBe(404);
    expect((await getCard(otherId)).status).toBe(200);
  });

  it('el borrado total desvincula todos los QRs y permite eliminar la cuenta', async () => {
    const owner = await newUser();
    const oldId = await issueUnclaimedCard();
    const activeId = await issueUnclaimedCard();
    await owner.client.rpc('claim_card', {
      p_card_id: oldId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    await owner.client.rpc('replace_card', { p_new_card_id: activeId });

    expect((await owner.client.rpc('delete_my_card')).error).toBeNull();
    const remaining = await owner.client.from('public_cards').select('card_id');
    expect(remaining.data).toEqual([]);

    expect((await serviceClient().auth.admin.deleteUser(owner.userId)).error).toBeNull();
    const other = await newUser();
    const reclaim = await other.client.rpc('claim_card', {
      p_card_id: activeId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    expect(reclaim.error).not.toBeNull();
  });

  it('la app Android retirada no puede crear fichas ni editar QRs de un lote', async () => {
    const user = await newUser();
    const invented = await user.client.rpc('publish_card', {
      p_card_id: newCardId(),
      p_payload: sampleCard(),
    });
    expect(invented.error).not.toBeNull();

    const cardId = await issueUnclaimedCard();
    const unclaimed = await user.client.rpc('publish_card', {
      p_card_id: cardId,
      p_payload: sampleCard(),
    });
    expect(unclaimed.error).not.toBeNull();
  });
});
