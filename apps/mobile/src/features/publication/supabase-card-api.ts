import { createClient } from '@supabase/supabase-js';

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

  const ensureSession = async (): Promise<void> => {
    const { data } = await client.auth.getSession();
    if (data.session) return;
    const { error } = await client.auth.signInAnonymously();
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
    deleteAll: async () => {
      const { data } = await client.auth.getSession();
      // Sin sesión nunca se publicó nada desde este dispositivo.
      if (!data.session) return;
      await call('delete_my_cards', {});
      await client.auth.signOut();
    },
  };
};
