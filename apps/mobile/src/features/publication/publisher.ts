import {
  generateCardId,
  toPublicProjection,
  type EmergencyProfile,
  type PublicProjection,
  type Visibility,
} from '@moto-qr/shared';

import type { AppStorage, Publication } from '@/storage/app-storage';

/** Operaciones remotas sobre la ficha publicada (Supabase en producción). */
export interface CardApi {
  publish(cardId: string, projection: PublicProjection): Promise<void>;
  rotate(newCardId: string, projection: PublicProjection): Promise<void>;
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
    };
    await storage.savePublication(created);
    return created;
  };

  const sync = async (
    profile: EmergencyProfile | null,
    visibility: Visibility,
  ): Promise<SyncResult> => {
    if (profile === null) return 'nothing-to-publish';
    const projection = toPublicProjection(profile, visibility);
    const serialized = stableStringify(projection);
    const publication = await ensurePublication();
    if (publication.publishedProjection === serialized) return 'up-to-date';

    try {
      await api.publish(publication.cardId, projection);
    } catch {
      // Sin conexión o error del servidor: queda pendiente, la ficha local sigue disponible.
      return 'pending';
    }
    await storage.savePublication({
      ...publication,
      publishedProjection: serialized,
      publishedAt: now().toISOString(),
    });
    return 'published';
  };

  /** Revoca el link actual y publica la ficha con un identificador nuevo. */
  const rotate = async (
    profile: EmergencyProfile,
    visibility: Visibility,
  ): Promise<Publication> => {
    const projection = toPublicProjection(profile, visibility);
    const current = await ensurePublication();
    const cardId = newCardId();
    // Si el link actual nunca se publicó, no hay nada que revocar en el servidor.
    if (current.publishedProjection === null) await api.publish(cardId, projection);
    else await api.rotate(cardId, projection);

    const rotated: Publication = {
      cardId,
      publishedProjection: stableStringify(projection),
      publishedAt: now().toISOString(),
      printedQrText: null,
    };
    await storage.savePublication(rotated);
    return rotated;
  };

  return { ensurePublication, sync, rotate, deleteRemote: () => api.deleteAll() };
};

export type Publisher = ReturnType<typeof createPublisher>;
