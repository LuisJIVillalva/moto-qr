import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PRIVATE_PREFIXES = ['/e/', '/mi-ficha', '/admin', '/api/admin'];

const isPrivatePath = (pathname: string): boolean =>
  PRIVATE_PREFIXES.some(
    (prefix) =>
      pathname === prefix || pathname.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`),
  );

/**
 * 1. Refresca cookies de sesión de Supabase Auth en rutas que usan autenticación.
 * 2. Fija cabeceras estrictas de privacidad (`noindex`, `no-store`, `no-referrer`)
 *    en fichas (`/e/*`), gestión del titular (`/mi-ficha/*`) y panel de lotes (`/admin/*`, `/api/admin/*`).
 *    No toca `/privacidad`, `/manifest.webmanifest`, `/icons/*` ni `/sw.js`.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const pathname = request.nextUrl.pathname;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Solo refrescamos sesión en rutas de gestión/activación (nunca bloqueamos assets estáticos ni /privacidad).
  if (url && anonKey && isPrivatePath(pathname)) {
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    });
    await supabase.auth.getUser();
  }

  if (isPrivatePath(pathname)) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
  }

  return response;
}

export const config = {
  matcher: ['/e/:path*', '/mi-ficha/:path*', '/admin/:path*', '/api/admin/:path*'],
};
