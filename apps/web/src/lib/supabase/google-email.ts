import type { User } from '@supabase/supabase-js';

/**
 * Email de la cuenta solo si está confirmado y pertenece a la identidad de Google vinculada.
 * Una cuenta creada por email y contraseña (o anónima) nunca sirve para entrar a `/admin`.
 */
export const verifiedGoogleEmail = (
  user: Pick<User, 'email' | 'email_confirmed_at' | 'identities'>,
): string | null => {
  const email = user.email?.trim().toLowerCase();
  if (!email || !user.email_confirmed_at) return null;

  const matchesGoogle = (user.identities ?? []).some((identity) => {
    const identityEmail: unknown = identity.identity_data?.email;
    return (
      identity.provider === 'google' &&
      typeof identityEmail === 'string' &&
      identityEmail.trim().toLowerCase() === email
    );
  });
  return matchesGoogle ? email : null;
};
