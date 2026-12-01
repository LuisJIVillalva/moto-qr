import { palette } from '@moto-qr/shared';
import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed } from 'next/font/google';
import type { ReactNode } from 'react';

import './globals.css';

/** Tipografía condensada de la identidad visual: se descarga al compilar y se sirve desde el sitio. */
const display = Barlow_Condensed({
  weight: ['600', '700', '800'],
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

/** Variables CSS generadas desde la paleta compartida con la app (spec visual-identity). */
const themeCss = `:root {
  --bg: ${palette.background};
  --surface: ${palette.surface};
  --surface-raised: ${palette.surfaceRaised};
  --border: ${palette.border};
  --text: ${palette.text};
  --muted: ${palette.textMuted};
  --accent: ${palette.accent};
  --on-accent: ${palette.onAccent};
  --emergency: ${palette.emergency};
  --on-emergency: ${palette.onEmergency};
  --call: ${palette.call};
  --on-call: ${palette.onCall};
  --focus: ${palette.focus};
  color-scheme: dark;
}`;

export const metadata: Metadata = {
  title: 'MotoQR',
  description: 'Ficha médica de emergencia para motociclistas.',
  // Ninguna página de MotoQR debe aparecer en buscadores.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: palette.background,
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={display.variable}>
      <head>
        <style>{themeCss}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
