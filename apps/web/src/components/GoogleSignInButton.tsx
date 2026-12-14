'use client';

import { useState } from 'react';

import { createBrowserSupabaseClient } from '@/lib/supabase/browser';

interface GoogleSignInButtonProps {
  nextPath: string;
  label?: string;
}

export function GoogleSignInButton({
  nextPath,
  label = 'Continuar con Google',
}: GoogleSignInButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      if (authError) {
        setError('No pudimos iniciar sesión con Google. Intentá nuevamente.');
        setLoading(false);
      }
    } catch {
      setError('El inicio de sesión con Google no está configurado todavía.');
      setLoading(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => void handleSignIn()}
        disabled={loading}
        data-testid="google-signin-button"
      >
        {loading ? 'Redirigiendo a Google…' : label}
      </button>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
