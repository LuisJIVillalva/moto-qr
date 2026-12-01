import {
  contrastRatio,
  CONTRAST_PAIRS,
  palette,
  relativeLuminance,
  WCAG_AA_LARGE,
  WCAG_AA_NORMAL,
} from './palette';

describe('contrastRatio', () => {
  it('blanco sobre negro es 21:1 y un color consigo mismo es 1:1', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });

  it('no depende del orden de los colores', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(contrastRatio('#FFFFFF', '#000000'));
  });

  it('coincide con un valor de referencia de WCAG (#767676 sobre blanco ≈ 4,54)', () => {
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
  });

  it('rechaza colores con formato inválido', () => {
    expect(() => relativeLuminance('rojo')).toThrow(/Color inválido/);
  });
});

describe('palette "oscuro deportivo"', () => {
  it.each(CONTRAST_PAIRS)('$text sobre $on cumple WCAG 2.1 AA', ({ text, on, large }) => {
    const minimum = large ? WCAG_AA_LARGE : WCAG_AA_NORMAL;
    expect(contrastRatio(palette[text], palette[on])).toBeGreaterThanOrEqual(minimum);
  });

  it('es un tema oscuro: el fondo es casi negro', () => {
    expect(relativeLuminance(palette.background)).toBeLessThan(0.01);
  });
});
