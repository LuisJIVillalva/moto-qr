import { DEFAULT_VISIBILITY, emergencyProfileSchema, setFieldVisibility } from '@moto-qr/shared';

import type { Publication } from '@/storage/app-storage';

import { buildQrContent, cardUrl, needsReprint } from './qr-model';

const profile = emergencyProfileSchema.parse({
  displayName: 'Juan',
  bloodType: 'O+',
  allergies: ['Penicilina'],
  medications: ['PRIVADO'],
  contacts: [{ name: 'María', phone: '+5491155550000' }],
});

const publication: Publication = {
  cardId: 'Abc123Abc123Abc123Abc1',
  publishedProjection: null,
  publishedAt: null,
  printedQrText: null,
};

describe('qr-model', () => {
  it('arma el link de la ficha sin barras duplicadas', () => {
    expect(cardUrl('https://mqr.ar/', 'X')).toBe('https://mqr.ar/e/X');
  });

  it('el contenido del QR coincide con la proyección pública y termina con el link', () => {
    const { text, url } = buildQrContent(
      profile,
      DEFAULT_VISIBILITY,
      publication,
      'https://mqr.ar',
    );
    expect(url).toBe('https://mqr.ar/e/Abc123Abc123Abc123Abc1');
    expect(text).toContain('Sangre: O+');
    expect(text).toContain('Alergias: Penicilina');
    expect(text).toContain('Contacto: María +5491155550000');
    expect(text).not.toContain('PRIVADO');
    expect(text.split('\n').at(-1)).toBe(`Ficha completa: ${url}`);
  });

  it('respeta la visibilidad: un campo privado no va al QR', () => {
    const { text } = buildQrContent(
      profile,
      setFieldVisibility(DEFAULT_VISIBILITY, 'allergies', false),
      publication,
      'https://mqr.ar',
    );
    expect(text).not.toContain('Alergias');
  });

  describe('needsReprint', () => {
    it('no avisa si nunca se imprimió', () => {
      expect(needsReprint(publication, 'cualquier texto')).toBe(false);
    });

    it('avisa cuando el texto impreso ya no coincide con el actual', () => {
      const printed = buildQrContent(
        profile,
        DEFAULT_VISIBILITY,
        publication,
        'https://mqr.ar',
      ).text;
      const withNewAllergy = buildQrContent(
        { ...profile, allergies: ['Penicilina', 'Látex'] },
        DEFAULT_VISIBILITY,
        publication,
        'https://mqr.ar',
      ).text;

      expect(needsReprint({ ...publication, printedQrText: printed }, printed)).toBe(false);
      expect(needsReprint({ ...publication, printedQrText: printed }, withNewAllergy)).toBe(true);
    });
  });
});
