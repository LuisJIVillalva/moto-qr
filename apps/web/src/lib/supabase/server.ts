import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

import { verifiedGoogleEmail } from './google-email';

export const hasSupabasePublicEnv = (): boolean =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/** Cliente SSR de Supabase ligado a las cookies de la sesión actual del navegador. */
export const createServerSupabaseClient = async (): Promise<SupabaseClient | null> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // En Server Components puros no se pueden mutar cookies; proxy.ts las refresca.
        }
      },
    },
  });
};

/**
 * Cliente privilegiado con `SUPABASE_SERVICE_ROLE_KEY`.
 * Exclusivo de código `server-only` para verificar `private.admin_users` y operar lotes.
 */
export const createServiceSupabaseClient = () => {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el servidor');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
};

/** Obtiene el usuario autenticado verificando su JWT contra Supabase Auth. */
export const getAuthenticatedUser = async (): Promise<User | null> => {
  const client = await createServerSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.getUser();
  if (error) return null;
  return data.user;
};

export type AdminCheckResult =
  { ok: true; user: User; email: string } | { ok: false; status: 401 | 403 };

/**
 * Verifica que exista una sesión válida, con email confirmado por Google y registrado en
 * `private.admin_users`.
 * Cualquier eliminación de `private.admin_users` surte efecto inmediato en el próximo pedido.
 */
export const requireAdmin = async (): Promise<AdminCheckResult> => {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, status: 401 };

  const email = verifiedGoogleEmail(user);
  if (!email) return { ok: false, status: 403 };

  const service = createServiceSupabaseClient();
  const rpcResult = await service.rpc('is_admin_email', { p_email: email });
  if (rpcResult.error || rpcResult.data !== true) return { ok: false, status: 403 };

  return { ok: true, user, email };
};
