/**
 * Identidad visual "oscuro deportivo", compartida por la app y la ficha web
 * (spec visual-identity). Una sola fuente de colores: la web genera sus variables CSS
 * desde acá y la app su tema.
 */
export const palette = {
  /** Fondo general, casi negro. */
  background: '#0B0B0E',
  /** Tarjetas y superficies. */
  surface: '#17171D',
  /** Superficie destacada (tarjeta de datos vitales). */
  surfaceRaised: '#211A1C',
  border: '#2C2C35',
  text: '#F4F4F6',
  textMuted: '#A9A9B5',
  /** Acento de marca: botones principales y detalles. */
  accent: '#FF6B1A',
  /** Texto sobre el acento. */
  onAccent: '#0B0B0E',
  /** Rojo de emergencia: grupo sanguíneo, alertas, errores. */
  emergency: '#FF4D4D',
  onEmergency: '#0B0B0E',
  /** Llamar a un contacto. */
  call: '#3DDC84',
  onCall: '#0B0B0E',
  /** Foco visible para navegación con teclado. */
  focus: '#8FB0FF',
} as const;

export type PaletteColor = keyof typeof palette;

const channel = (value: number): number => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Luminancia relativa de un color #RRGGBB (WCAG 2.1). */
export const relativeLuminance = (hex: string): number => {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`Color inválido: ${hex}`);
  const [r, g, b] = [match[1], match[2], match[3]].map((part) =>
    channel(parseInt(part ?? '0', 16)),
  );
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};

/** Relación de contraste entre dos colores (de 1 a 21). */
export const contrastRatio = (foreground: string, background: string): number => {
  const [light, dark] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  ) as [number, number];
  return (light + 0.05) / (dark + 0.05);
};

/**
 * Combinaciones de texto sobre fondo que usan la app y la web.
 * `large`: solo se usa en texto grande (≥ 24 px, o ≥ 18,7 px en negrita): mínimo 3:1.
 */
export const CONTRAST_PAIRS: { text: PaletteColor; on: PaletteColor; large?: boolean }[] = [
  { text: 'text', on: 'background' },
  { text: 'text', on: 'surface' },
  { text: 'text', on: 'surfaceRaised' },
  { text: 'textMuted', on: 'background' },
  { text: 'textMuted', on: 'surface' },
  { text: 'textMuted', on: 'surfaceRaised' },
  { text: 'accent', on: 'background' },
  { text: 'accent', on: 'surface' },
  { text: 'onAccent', on: 'accent' },
  { text: 'emergency', on: 'background' },
  { text: 'emergency', on: 'surface' },
  { text: 'emergency', on: 'surfaceRaised' },
  { text: 'onEmergency', on: 'emergency' },
  { text: 'onCall', on: 'call' },
  { text: 'focus', on: 'background' },
];

export const WCAG_AA_NORMAL = 4.5;
export const WCAG_AA_LARGE = 3;
