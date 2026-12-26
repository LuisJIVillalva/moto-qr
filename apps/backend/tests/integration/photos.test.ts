/**
 * Bucket privado `card-photos` con políticas por dueño y foto en GET /card/<id>/photo.
 */
import {
  anonClient,
  defaultConsentVersion,
  env,
  getCard,
  issueUnclaimedCard,
  newUser,
  randomIp,
  sampleCard,
} from './helpers';

// JPEG válido de 1×1 píxel.
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);

const BUCKET = 'card-photos';
type Client = Awaited<ReturnType<typeof newUser>>['client'];

const upload = (client: Client, path: string, contentType = 'image/jpeg') =>
  client.storage.from(BUCKET).upload(path, JPEG, { contentType, upsert: true });

describe('bucket card-photos: políticas por dueño', () => {
  it('el dueño sube, reemplaza, lee y borra su propia foto', async () => {
    const { client, userId } = await newUser();
    const path = `${userId}/photo.jpg`;

    expect((await upload(client, path)).error).toBeNull();
    expect((await upload(client, path)).error).toBeNull(); // reemplazo
    expect((await client.storage.from(BUCKET).download(path)).error).toBeNull();

    const removed = await client.storage.from(BUCKET).remove([path]);
    expect(removed.error).toBeNull();
    expect(removed.data).toHaveLength(1);
    expect((await client.storage.from(BUCKET).download(path)).error).not.toBeNull();
  });

  it('solo se puede guardar en <uid>/photo.jpg y en JPEG', async () => {
    const { client, userId } = await newUser();
    expect((await upload(client, `${userId}/otra.jpg`)).error).not.toBeNull();
    expect((await upload(client, `photo.jpg`)).error).not.toBeNull();
    expect((await upload(client, `${userId}/photo.jpg`, 'image/png')).error).not.toBeNull();
  });

  it('otro usuario y anon no pueden leer, reemplazar ni borrar la foto ajena', async () => {
    const owner = await newUser();
    const intruder = await newUser();
    const path = `${owner.userId}/photo.jpg`;
    await upload(owner.client, path);

    expect((await intruder.client.storage.from(BUCKET).download(path)).error).not.toBeNull();
    expect((await upload(intruder.client, path)).error).not.toBeNull();
    const removed = await intruder.client.storage.from(BUCKET).remove([path]);
    expect(removed.data ?? []).toHaveLength(0);

    const anon = anonClient();
    expect((await anon.storage.from(BUCKET).download(path)).error).not.toBeNull();
    const { data } = anon.storage.from(BUCKET).getPublicUrl(path);
    expect((await fetch(data.publicUrl)).ok).toBe(false);

    // La foto del dueño sigue ahí.
    expect((await owner.client.storage.from(BUCKET).download(path)).error).toBeNull();
  });
});

describe('GET /card/<id>/photo', () => {
  const claimWithPhoto = async (hasPhoto: boolean, uploadPhoto: boolean) => {
    const owner = await newUser();
    const cardId = await issueUnclaimedCard();
    if (uploadPhoto) await upload(owner.client, `${owner.userId}/photo.jpg`);
    await owner.client.rpc('claim_card', {
      p_card_id: cardId,
      p_payload: hasPhoto ? { ...sampleCard(), hasPhoto: true } : sampleCard(),
      p_consent_version: defaultConsentVersion,
    });
    return { owner, cardId };
  };

  const getPhoto = (cardId: string) =>
    fetch(`${env.functionsUrl}/card/${cardId}/photo`, {
      headers: { 'x-forwarded-for': randomIp() },
    });

  it('con foto cargada entrega la imagen, sin caché, y conserva foto tras reemplazar sticker', async () => {
    const { owner, cardId } = await claimWithPhoto(true, true);
    const response = await getPhoto(cardId);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(Buffer.from(await response.arrayBuffer()).equals(JPEG)).toBe(true);

    const replacementId = await issueUnclaimedCard();
    await owner.client.rpc('replace_card', { p_new_card_id: replacementId });
    expect((await getPhoto(cardId)).status).toBe(404);
    expect((await getPhoto(replacementId)).status).toBe(200);
  });

  it('la ficha no expone el id del dueño ni la ubicación de la foto', async () => {
    const { owner, cardId } = await claimWithPhoto(true, true);
    const text = await (await getCard(cardId)).text();
    expect(text).toContain('"hasPhoto":true');
    expect(text).not.toContain(owner.userId);
    expect(text).not.toContain('storage');
  });

  it('sin hasPhoto o en QR unclaimed devuelve 404', async () => {
    const { cardId } = await claimWithPhoto(false, true);
    const unclaimedId = await issueUnclaimedCard();
    expect((await getPhoto(cardId)).status).toBe(404);
    expect((await getPhoto(unclaimedId)).status).toBe(404);
  });
});
