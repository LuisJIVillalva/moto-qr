import { palette } from '@moto-qr/shared';
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MotoQR – Ficha médica de emergencia',
    short_name: 'MotoQR',
    description: 'Ficha médica de emergencia con QR para motociclistas.',
    start_url: '/mi-ficha',
    display: 'standalone',
    background_color: palette.background,
    theme_color: palette.background,
    lang: 'es-AR',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
