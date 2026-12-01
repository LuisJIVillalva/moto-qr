import { DEFAULT_VISIBILITY, emergencyProfileSchema, setFieldVisibility } from '@moto-qr/shared';

import { createTestStorage } from '@/test-utils';

import { createPublisher, stableStringify, type CardApi } from './publisher';

const profile = emergencyProfileSchema.parse({
  displayName: 'Juan',
  bloodType: 'O+',
  allergies: ['Penicilina'],
  medications: ['PRIVADO'],
  contacts: [{ name: 'María', phone: '+5491155550000' }],
});

const createApi = () => {
  let online = true;
  const api = {
    publish: jest.fn<Promise<void>, Parameters<CardApi['publish']>>(() =>
      online ? Promise.resolve() : Promise.reject(new Error('sin conexión')),
    ),
    rotate: jest.fn<Promise<void>, Parameters<CardApi['rotate']>>(() => Promise.resolve()),
    uploadPhoto: jest.fn<Promise<void>, [string]>(() =>
      online ? Promise.resolve() : Promise.reject(new Error('sin conexión')),
    ),
    deletePhoto: jest.fn<Promise<void>, []>(() => Promise.resolve()),
    deleteAll: jest.fn<Promise<void>, []>(() => Promise.resolve()),
  };
  return { api, setOnline: (value: boolean) => (online = value) };
};

let ids = 0;
const sequentialIds = () => `id${String(++ids).padStart(20, '0')}`;

describe('createPublisher', () => {
  it('publica solo la proyección pública y recuerda lo publicado', async () => {
    const { api } = createApi();
    const { storage } = createTestStorage();
    const publisher = createPublisher({ api, storage, newCardId: sequentialIds });

    expect(await publisher.sync(profile, DEFAULT_VISIBILITY)).toBe('published');
    const [cardId, projection] = api.publish.mock.calls[0] ?? [];
    expect(cardId).toMatch(/^id\d{20}$/);
    expect(JSON.stringify(projection)).not.toContain('PRIVADO');

    // Sin cambios no vuelve a publicar.
    expect(await publisher.sync(profile, DEFAULT_VISIBILITY)).toBe('up-to-date');
    expect(api.publish).toHaveBeenCalledTimes(1);
  });

  it('un guardado sin conexión queda pendiente y se publica al recuperarla', async () => {
    const { api, setOnline } = createApi();
    const { storage } = createTestStorage();
    const publisher = createPublisher({ api, storage, newCardId: sequentialIds });

    setOnline(false);
    expect(await publisher.sync(profile, DEFAULT_VISIBILITY)).toBe('pending');
    expect((await storage.getPublication())?.publishedProjection).toBeNull();

    setOnline(true);
    expect(await publisher.sync(profile, DEFAULT_VISIBILITY)).toBe('published');
    // Se publica con el mismo identificador que ya mostraba el QR.
    expect(api.publish.mock.calls[1]?.[0]).toBe(api.publish.mock.calls[0]?.[0]);
  });

  it('vuelve a publicar cuando cambia la visibilidad', async () => {
    const { api } = createApi();
    const { storage } = createTestStorage();
    const publisher = createPublisher({ api, storage, newCardId: sequentialIds });

    await publisher.sync(profile, DEFAULT_VISIBILITY);
    await publisher.sync(profile, setFieldVisibility(DEFAULT_VISIBILITY, 'medications', true));

    expect(api.publish).toHaveBeenCalledTimes(2);
    expect(api.publish.mock.calls[1]?.[1].medications).toEqual(['PRIVADO']);
  });

  it('sin ficha no publica nada', async () => {
    const { api } = createApi();
    const publisher = createPublisher({ api, storage: createTestStorage().storage });
    expect(await publisher.sync(null, DEFAULT_VISIBILITY)).toBe('nothing-to-publish');
    expect(api.publish).not.toHaveBeenCalled();
  });

  it('regenerar cambia el identificador, revoca el anterior y borra la marca de impresión', async () => {
    const { api } = createApi();
    const { storage } = createTestStorage();
    const publisher = createPublisher({ api, storage, newCardId: sequentialIds });
    await publisher.sync(profile, DEFAULT_VISIBILITY);
    const before = await publisher.ensurePublication();
    await storage.savePublication({ ...before, printedQrText: 'texto impreso' });

    const rotated = await publisher.rotate(profile, DEFAULT_VISIBILITY);

    expect(rotated.cardId).not.toBe(before.cardId);
    expect(api.rotate).toHaveBeenCalledWith(rotated.cardId, expect.any(Object));
    expect((await storage.getPublication())?.printedQrText).toBeNull();
  });

  it('regenerar un link nunca publicado lo publica directamente', async () => {
    const { api } = createApi();
    const publisher = createPublisher({
      api,
      storage: createTestStorage().storage,
      newCardId: sequentialIds,
    });

    await publisher.rotate(profile, DEFAULT_VISIBILITY);
    expect(api.rotate).not.toHaveBeenCalled();
    expect(api.publish).toHaveBeenCalledTimes(1);
  });
});

describe('createPublisher con foto', () => {
  const photo = { base64: 'QUJD', hash: 'hash-1' };
  const publicPhoto = setFieldVisibility(DEFAULT_VISIBILITY, 'photo', true);

  it('una foto nueva es privada: no se sube ni se publica hasPhoto', async () => {
    const { api } = createApi();
    const publisher = createPublisher({
      api,
      storage: createTestStorage().storage,
      newCardId: sequentialIds,
    });

    await publisher.sync(profile, DEFAULT_VISIBILITY, photo);
    expect(api.uploadPhoto).not.toHaveBeenCalled();
    expect(api.publish.mock.calls[0]?.[1]).not.toHaveProperty('hasPhoto');
  });

  it('al hacerla pública la sube ANTES de publicar hasPhoto', async () => {
    const { api } = createApi();
    const order: string[] = [];
    api.uploadPhoto.mockImplementation(() => {
      order.push('foto');
      return Promise.resolve();
    });
    api.publish.mockImplementation(() => {
      order.push('ficha');
      return Promise.resolve();
    });
    const publisher = createPublisher({
      api,
      storage: createTestStorage().storage,
      newCardId: sequentialIds,
    });

    expect(await publisher.sync(profile, publicPhoto, photo)).toBe('published');
    expect(order).toEqual(['foto', 'ficha']);
    expect(api.uploadPhoto).toHaveBeenCalledWith('QUJD');
    expect(api.publish.mock.calls[0]?.[1].hasPhoto).toBe(true);
  });

  it('no vuelve a subir la misma foto; sí la sube si cambió', async () => {
    const { api } = createApi();
    const publisher = createPublisher({
      api,
      storage: createTestStorage().storage,
      newCardId: sequentialIds,
    });

    await publisher.sync(profile, publicPhoto, photo);
    expect(await publisher.sync(profile, publicPhoto, photo)).toBe('up-to-date');
    expect(api.uploadPhoto).toHaveBeenCalledTimes(1);

    await publisher.sync(profile, publicPhoto, { base64: 'WFla', hash: 'hash-2' });
    expect(api.uploadPhoto).toHaveBeenCalledTimes(2);
    expect(api.uploadPhoto).toHaveBeenLastCalledWith('WFla');
  });

  it('al volverla privada la borra del servidor y publica sin hasPhoto', async () => {
    const { api } = createApi();
    const publisher = createPublisher({
      api,
      storage: createTestStorage().storage,
      newCardId: sequentialIds,
    });

    await publisher.sync(profile, publicPhoto, photo);
    await publisher.sync(profile, DEFAULT_VISIBILITY, photo);
    expect(api.deletePhoto).toHaveBeenCalledTimes(1);
    expect(api.publish.mock.calls[1]?.[1]).not.toHaveProperty('hasPhoto');
  });

  it('al quitar la foto la borra del servidor', async () => {
    const { api } = createApi();
    const publisher = createPublisher({
      api,
      storage: createTestStorage().storage,
      newCardId: sequentialIds,
    });

    await publisher.sync(profile, publicPhoto, photo);
    await publisher.sync(profile, publicPhoto, null);
    expect(api.deletePhoto).toHaveBeenCalledTimes(1);
  });

  it('sin conexión queda pendiente y sube la foto al volver', async () => {
    const { api, setOnline } = createApi();
    const publisher = createPublisher({
      api,
      storage: createTestStorage().storage,
      newCardId: sequentialIds,
    });

    setOnline(false);
    expect(await publisher.sync(profile, publicPhoto, photo)).toBe('pending');
    setOnline(true);
    expect(await publisher.sync(profile, publicPhoto, photo)).toBe('published');
    expect(api.publish.mock.calls.at(-1)?.[1].hasPhoto).toBe(true);
  });
});

describe('stableStringify', () => {
  it('no depende del orden de las claves', () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: 3 } })).toBe(
      stableStringify({ a: { c: 3, d: 2 }, b: 1 }),
    );
  });
});
