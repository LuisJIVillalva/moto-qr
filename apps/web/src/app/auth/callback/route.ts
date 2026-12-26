import { NextResponse, type NextRequest } from 'next/server';

import { sanitizeNextPath } from '@/lib/supabase/safe-next';
import { createServerSupabaseClient } from '@/lib/supabase/server';

/** Intercambia el código OAuth de Google por cookies de sesión y redirige a la ruta interna `next`. */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const nextPath = sanitizeNextPath(url.searchParams.get('next'));

  if (code) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      await supabase.auth.exchangeCodeForSession(code);
    }
  }

  return NextResponse.redirect(new URL(nextPath, url.origin));
}
