import { createClient } from '@supabase/supabase-js';

import { base64ToBytes } from '@/features/photo/photo';
import type { AppStorage } from '@/storage/app-storage';

import type { CardApi } from './publisher';

/**
 * CardApi sobre Supabase: usuario anónimo (sin email) y las funciones SQL
 * publish_card / rotate_card / delete_my_cards (RLS aplica en el servidor).
 */
export const createSupabaseCardApi = (
  { supabaseUrl, supabaseAnonKey }: { supabaseUrl: string; supabaseAnonKey: string },
  storage: AppStorage,
): CardApi => {
  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: storage.sessionStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });

  /** Asegura una sesión anónima y devuelve el id del usuario. */
  const ensureSession = async (): Promise<string> => {
    const { data } = await client.auth.getSession();
    if (data.session) return data.session.user.id;
    const { data: signedIn, error } = await client.auth.signInAnonymously();
    if (error || !signedIn.user) throw error ?? new Error('Sin usuario anónimo');
    return signedIn.user.id;
  };

  /** Ruta de la foto en el bucket privado: una sola por usuario (políticas por dueño). */
  const photoPath = (userId: string) => `${userId}/photo.jpg`;
  const photos = () => client.storage.from('card-photos');

  const deletePhoto = async (): Promise<void> => {
    const userId = await ensureSession();
    const { error } = await photos().remove([photoPath(userId)]);
    if (error) throw error;
  };

  const call = async (fn: string, args: Record<string, unknown>): Promise<void> => {
    await ensureSession();
    const { error } = await client.rpc(fn, args);
    if (error) throw error;
  };

  return {
    publish: (cardId, projection) =>
      call('publish_card', { p_card_id: cardId, p_payload: projection }),
    rotate: (newCardId, projection) =>
      call('rotate_card', { p_new_card_id: newCardId, p_payload: projection }),
    uploadPhoto: async (base64Jpeg) => {
      const userId = await ensureSession();
      const { error } = await photos().upload(photoPath(userId), base64ToBytes(base64Jpeg), {
        contentType: 'image/jpeg',
        upsert: true,
      });
      if (error) throw error;
    },
    deletePhoto,
    deleteAll: async () => {
      const { data } = await client.auth.getSession();
      // Sin sesión nunca se publicó nada desde este dispositivo.
      if (!data.session) return;
      // Primero la foto y después las fichas (design.md §5).
      await deletePhoto();
      await call('delete_my_cards', {});
      await client.auth.signOut();
    },
  };
};
