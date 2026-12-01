import { NextResponse } from 'next/server';

/**
 * Cabeceras de privacidad para las fichas (/e/<id>): no indexar, no cachear,
 * no filtrar la URL (que contiene el identificador) a otros sitios.
 */
export function proxy() {
  const response = NextResponse.next();
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}

export const config = { matcher: '/e/:path*' };
