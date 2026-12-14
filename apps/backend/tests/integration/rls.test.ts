/**
 * Tarea 2.1: Row Level Security y RPCs controladas sobre public_cards y private.admin_users.
 * Nadie puede inventar card_ids ni modificar fichas ajenas; solo se activan QRs pre-emitidos.
 */
import {
  anonClient,
  defaultConsentVersion,
  issueUnclaimedCard,
  newCardId,
  newUser,
  sampleCard,
} from './helpers';

describe('public_cards: RLS y RPCs del titular', () => {
  it('el dueño reclama un QR pre-generado y lee su propia ficha', async () => {
    const owner = await newUser();
    const cardId = await issueUnclaimedCard();

    const { error } = await owner.client.rpc('claim_card', {
      p_card_id: cardId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    expect(error).toBeNull();

    const { data } = await owner.client
      .from('public_cards')
      .select('card_id, owner, status, payload, consent_version');
    expect(data).toEqual([
      {
        card_id: cardId,
        owner: owner.userId,
        status: 'active',
        payload: sampleCard(),
        consent_version: defaultConsentVersion,
      },
    ]);
  });

  it('rechaza escrituras directas e intentos de reclamar un card_id no emitido', async () => {
    const user = await newUser();
    const arbitraryId = newCardId();

    const directInsert = await user.client.from('public_cards').insert({
      card_id: arbitraryId,
      owner: user.userId,
      status: 'active',
      payload: sampleCard(),
    });
    expect(directInsert.error).not.toBeNull();

    const claimUnissued = await user.client.rpc('claim_card', {
      p_card_id: arbitraryId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    expect(claimUnissued.error).not.toBeNull();
  });

  it('otro usuario no puede leer, reclamar, modificar ni borrar la ficha ajena', async () => {
    const owner = await newUser();
    const intruder = await newUser();
    const cardId = await issueUnclaimedCard();
    await owner.client.rpc('claim_card', {
      p_card_id: cardId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });

    const read = await intruder.client.from('public_cards').select('*').eq('card_id', cardId);
    expect(read.data).toEqual([]);

    const hijack = await intruder.client.rpc('claim_card', {
      p_card_id: cardId,
      p_payload: sampleCard('A-'),
      p_consent_version: defaultConsentVersion,
    });
    expect(hijack.error).not.toBeNull();

    const update = await intruder.client
      .from('public_cards')
      .update({ payload: { hackeado: true } })
      .eq('card_id', cardId)
      .select();
    expect(update.error).not.toBeNull();

    const remove = await intruder.client
      .from('public_cards')
      .delete()
      .eq('card_id', cardId)
      .select();
    expect(remove.error).not.toBeNull();

    // La ficha del dueño sigue intacta.
    const { data } = await owner.client
      .from('public_cards')
      .select('payload')
      .eq('card_id', cardId);
    expect(data).toEqual([{ payload: sampleCard() }]);
  });

  it('sin sesión no se puede leer la tabla ni llamar RPCs de titular', async () => {
    const anon = anonClient();
    const cardId = await issueUnclaimedCard();

    expect((await anon.from('public_cards').select('*')).error).not.toBeNull();
    expect(
      (
        await anon.rpc('claim_card', {
          p_card_id: cardId,
          p_payload: sampleCard(),
          p_consent_version: defaultConsentVersion,
        })
      ).error,
    ).not.toBeNull();
  });

  it('los usuarios comunes no pueden llamar a RPCs de lectura pública ni de lotes/admin', async () => {
    const user = await newUser();
    expect(
      (await user.client.rpc('get_public_card', { p_card_id: newCardId() })).error,
    ).not.toBeNull();
    expect((await user.client.rpc('is_admin_email', { p_email: user.email })).error).not.toBeNull();
    expect(
      (
        await user.client.rpc('create_qr_batch', {
          p_batch: 'lote-intruso',
          p_card_ids: [newCardId()],
        })
      ).error,
    ).not.toBeNull();
    expect((await user.client.rpc('list_qr_batches')).error).not.toBeNull();
    expect((await user.client.rpc('get_batch_cards', { p_batch: 'lote-01' })).error).not.toBeNull();
  });

  it('permite un solo QR activo por cuenta y rechaza payloads o consentimientos inválidos', async () => {
    const user = await newUser();
    const firstId = await issueUnclaimedCard();
    const secondId = await issueUnclaimedCard();

    expect(
      (
        await user.client.rpc('claim_card', {
          p_card_id: firstId,
          p_payload: sampleCard(),
          p_consent_version: 0,
        })
      ).error,
    ).not.toBeNull();

    expect(
      (
        await user.client.rpc('claim_card', {
          p_card_id: firstId,
          p_payload: { relleno: 'x'.repeat(9000) },
          p_consent_version: defaultConsentVersion,
        })
      ).error,
    ).not.toBeNull();

    expect(
      (
        await user.client.rpc('claim_card', {
          p_card_id: firstId,
          p_payload: sampleCard(),
          p_consent_version: defaultConsentVersion,
        })
      ).error,
    ).toBeNull();

    const secondClaim = await user.client.rpc('claim_card', {
      p_card_id: secondId,
      p_payload: sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    expect(secondClaim.error).not.toBeNull();
  });
});
