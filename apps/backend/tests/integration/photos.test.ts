/**
 * Cambio add-profile-photo-and-sport-theme, tareas 3.1 y 3.2:
 * bucket privado `card-photos` con políticas por dueño y foto en la lectura pública.
 */
import {
  anonClient,
  env,
  getCard,
  newCardId,
  newUser,
  randomIp,
  sampleProjection,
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

  it('solo se puede guardar en <uid>/photo.jpg', async () => {
    const { client, userId } = await newUser();
    expect((await upload(client, `${userId}/otra.jpg`)).error).not.toBeNull();
    expect((await upload(client, `photo.jpg`)).error).not.toBeNull();
  });

  it('solo acepta JPEG', async () => {
    const { client, userId } = await newUser();
    expect((await upload(client, `${userId}/photo.jpg`, 'image/png')).error).not.toBeNull();
  });

  it('otro usuario no puede leer, reemplazar ni borrar la foto ajena', async () => {
    const owner = await newUser();
    const intruder = await newUser();
    const path = `${owner.userId}/photo.jpg`;
    await upload(owner.client, path);

    expect((await intruder.client.storage.from(BUCKET).download(path)).error).not.toBeNull();
    expect((await upload(intruder.client, path)).error).not.toBeNull();
    const removed = await intruder.client.storage.from(BUCKET).remove([path]);
    expect(removed.data ?? []).toHaveLength(0);

    // La foto del dueño sigue ahí.
    expect((await owner.client.storage.from(BUCKET).download(path)).error).toBeNull();
  });

  it('sin sesión no se puede listar ni leer', async () => {
    const owner = await newUser();
    await upload(owner.client, `${owner.userId}/photo.jpg`);
    const anon = anonClient();

    const listed = await anon.storage.from(BUCKET).list(owner.userId);
    expect(listed.data ?? []).toHaveLength(0);
    expect(
      (await anon.storage.from(BUCKET).download(`${owner.userId}/photo.jpg`)).error,
    ).not.toBeNull();
    // El bucket no es público: no hay URL pública que funcione.
    const { data } = anon.storage.from(BUCKET).getPublicUrl(`${owner.userId}/photo.jpg`);
    expect((await fetch(data.publicUrl)).ok).toBe(false);
  });
});

describe('GET /card/<id>/photo', () => {
  const publishWithPhoto = async (hasPhoto: boolean, uploadPhoto: boolean) => {
    const owner = await newUser();
    const cardId = newCardId();
    if (uploadPhoto) await upload(owner.client, `${owner.userId}/photo.jpg`);
    await owner.client.rpc('publish_card', {
      p_card_id: cardId,
      p_payload: hasPhoto ? { ...sampleProjection(), hasPhoto: true } : sampleProjection(),
    });
    return { owner, cardId };
  };

  const getPhoto = (cardId: string) =>
    fetch(`${env.functionsUrl}/card/${cardId}/photo`, {
      headers: { 'x-forwarded-for': randomIp() },
    });

  it('con foto pública entrega la imagen, sin caché', async () => {
    const { cardId } = await publishWithPhoto(true, true);
    const response = await getPhoto(cardId);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(Buffer.from(await response.arrayBuffer()).equals(JPEG)).toBe(true);
  });

  it('la ficha no expone el id del dueño ni la ubicación de la foto', async () => {
    const { owner, cardId } = await publishWithPhoto(true, true);
    const text = await (await getCard(cardId)).text();
    expect(text).toContain('"hasPhoto":true');
    expect(text).not.toContain(owner.userId);
    expect(text).not.toContain('storage');
  });

  it('con la foto privada no se entrega aunque el archivo exista', async () => {
    const { cardId } = await publishWithPhoto(false, true);
    expect((await getPhoto(cardId)).status).toBe(404);
  });

  it('con hasPhoto pero sin archivo subido, la ficha se ve y la foto no', async () => {
    const { cardId } = await publishWithPhoto(true, false);
    expect((await getCard(cardId)).status).toBe(200);
    expect((await getPhoto(cardId)).status).toBe(404);
  });

  it('una ficha revocada no entrega la foto', async () => {
    const { owner, cardId } = await publishWithPhoto(true, true);
    await owner.client.rpc('rotate_card', {
      p_new_card_id: newCardId(),
      p_payload: { ...sampleProjection(), hasPhoto: true },
    });
    expect((await getPhoto(cardId)).status).toBe(404);
  });
});
