import { handleDeleteAccount } from '@/lib/account/delete-account-handler';
import {
  createServerSupabaseClient,
  createServiceSupabaseClient,
  getAuthenticatedUser,
} from '@/lib/supabase/server';

/** Borrado total del titular. La cuenta se elimina con la clave de servicio, solo en el servidor. */
export async function DELETE() {
  return handleDeleteAccount({
    getUserId: async () => (await getAuthenticatedUser())?.id ?? null,
    deletePhoto: async (userId) => {
      const { error } = await createServiceSupabaseClient()
        .storage.from('card-photos')
        .remove([`${userId}/photo.jpg`]);
      if (error) throw error;
    },
    revokeCard: async () => {
      // Con la sesión del titular: la RPC solo afecta sus propios QRs.
      const client = await createServerSupabaseClient();
      if (!client) throw new Error('Supabase no está configurado');
      const result = await client.rpc('delete_my_card');
      if (result.error) throw result.error;
    },
    deleteUser: async (userId) => {
      const { error } = await createServiceSupabaseClient().auth.admin.deleteUser(userId);
      if (error) throw error;
    },
  });
}
