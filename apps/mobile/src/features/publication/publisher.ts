import {
  generateCardId,
  toPublicProjection,
  type EmergencyProfile,
  type PublicProjection,
  type Visibility,
} from '@moto-qr/shared';

import type { StoredPhoto } from '@/features/photo/photo';
import type { AppStorage, Publication } from '@/storage/app-storage';

/** Operaciones remotas sobre la ficha publicada (Supabase en producción). */
export interface CardApi {
  publish(cardId: string, projection: PublicProjection): Promise<void>;
  rotate(newCardId: string, projection: PublicProjection): Promise<void>;
  /** Sube (o reemplaza) la foto del usuario en el almacenamiento privado. */
  uploadPhoto(base64Jpeg: string): Promise<void>;
  /** Borra la foto del usuario del almacenamiento (no falla si no existía). */
  deletePhoto(): Promise<void>;
  /** Borra la foto y todas las fichas del usuario. */
  deleteAll(): Promise<void>;
}

export type SyncResult = 'published' | 'up-to-date' | 'pending' | 'nothing-to-publish';

/** JSON con claves ordenadas: la misma proyección produce siempre el mismo texto. */
export const stableStringify = (value: unknown): string =>
  JSON.stringify(value, (_key, val: unknown) =>
    val !== null && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(
          Object.entries(val as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
        )
      : val,
  );

/**
 * Publica la proyección pública de la ficha. Es local-first: si no hay conexión, la
 * publicación queda pendiente y se reintenta con `sync()` (al recuperar la conexión,
 * al abrir la app o al guardar cambios).
 */
export const createPublisher = ({
  api,
  storage,
  newCardId = generateCardId,
  now = () => new Date(),
}: {
  api: CardApi;
  storage: AppStorage;
  newCardId?: () => string;
  now?: () => Date;
}) => {
  /** Publicación actual; si no existe, la crea con un identificador nuevo (aún sin publicar). */
  const ensurePublication = async (): Promise<Publication> => {
    const existing = await storage.getPublication();
    if (existing) return existing;
    const created: Publication = {
      cardId: newCardId(),
      publishedProjection: null,
      publishedAt: null,
      printedQrText: null,
      publishedPhotoHash: null,
    };
    await storage.savePublication(created);
    return created;
  };

  /**
   * Deja la foto del servidor como corresponde a la ficha: subida si es pública y cambió,
   * borrada si dejó de ser pública o se quitó. Devuelve el hash publicado.
   */
  const syncPhoto = async (
    publication: Publication,
    photo: StoredPhoto | null,
    isPublic: boolean,
  ): Promise<string | null> => {
    const wanted = isPublic && photo !== null ? photo : null;
    if (wanted === null) {
      if (publication.publishedPhotoHash !== null) await api.deletePhoto();
      return null;
    }
    if (publication.publishedPhotoHash !== wanted.hash) await api.uploadPhoto(wanted.base64);
    return wanted.hash;
  };

  const sync = async (
    profile: EmergencyProfile | null,
    visibility: Visibility,
    photo: StoredPhoto | null = null,
  ): Promise<SyncResult> => {
    if (profile === null) return 'nothing-to-publish';
    const projection = toPublicProjection(profile, visibility, { hasPhoto: photo !== null });
    const serialized = stableStringify(projection);
    const publication = await ensurePublication();
    const photoHash = projection.hasPhoto && photo ? photo.hash : null;
    if (
      publication.publishedProjection === serialized &&
      publication.publishedPhotoHash === photoHash
    ) {
      return 'up-to-date';
    }

    try {
      // La foto se sube ANTES de publicar hasPhoto, así la ficha nunca apunta a una foto
      // que todavía no existe (design.md §3).
      const publishedPhotoHash = await syncPhoto(publication, photo, projection.hasPhoto === true);
      await storage.savePublication({ ...publication, publishedPhotoHash });
      await api.publish(publication.cardId, projection);
      await storage.savePublication({
        ...publication,
        publishedPhotoHash,
        publishedProjection: serialized,
        publishedAt: now().toISOString(),
      });
    } catch {
      // Sin conexión o error del servidor: queda pendiente, la ficha local sigue disponible.
      return 'pending';
    }
    return 'published';
  };

  /** Revoca el link actual y publica la ficha con un identificador nuevo. */
  const rotate = async (
    profile: EmergencyProfile,
    visibility: Visibility,
    photo: StoredPhoto | null = null,
  ): Promise<Publication> => {
    const projection = toPublicProjection(profile, visibility, { hasPhoto: photo !== null });
    const current = await ensurePublication();
    const cardId = newCardId();
    // Si el link actual nunca se publicó, no hay nada que revocar en el servidor.
    if (current.publishedProjection === null) await api.publish(cardId, projection);
    else await api.rotate(cardId, projection);

    // La foto vive en <uid>/photo.jpg y no depende del link: no hace falta moverla.
    const rotated: Publication = {
      cardId,
      publishedProjection: stableStringify(projection),
      publishedAt: now().toISOString(),
      printedQrText: null,
      publishedPhotoHash: current.publishedPhotoHash,
    };
    await storage.savePublication(rotated);
    return rotated;
  };

  return { ensurePublication, sync, rotate, deleteRemote: () => api.deleteAll() };
};

export type Publisher = ReturnType<typeof createPublisher>;
