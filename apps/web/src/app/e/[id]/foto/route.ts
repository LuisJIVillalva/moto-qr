import { headers } from 'next/headers';

import { getPublicCardPhoto } from '@/lib/card-api';

export const dynamic = 'force-dynamic';

const PRIVATE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
} as const;

/** Foto pública de la ficha. Misma respuesta 404 para inexistente, privada o revocada. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const visitorIp = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim();
  const photo = await getPublicCardPhoto(id, visitorIp);

  if (photo === null) {
    return new Response('Foto no disponible', {
      status: 404,
      headers: { ...PRIVATE_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  return new Response(photo, {
    status: 200,
    headers: { ...PRIVATE_HEADERS, 'Content-Type': 'image/jpeg' },
  });
}
