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
  publishedPhotoHash: null,
};

const BASE = 'https://mqr.ar';

describe('qr-model', () => {
  it('arma el link de la ficha sin barras duplicadas', () => {
    expect(cardUrl('https://mqr.ar/', 'X')).toBe('https://mqr.ar/e/X');
  });

  it('el QR lleva solo el link, para que lo abra cualquier cámara', () => {
    const { url } = buildQrContent(profile, DEFAULT_VISIBILITY, publication, BASE);
    expect(url).toBe('https://mqr.ar/e/Abc123Abc123Abc123Abc1');
  });

  it('los datos vitales públicos van como texto para imprimir junto al QR', () => {
    const { summaryLines } = buildQrContent(profile, DEFAULT_VISIBILITY, publication, BASE);
    expect(summaryLines).toEqual([
      'Sangre: O+',
      'Alergias: Penicilina',
      'Contacto: María +5491155550000',
      'Nombre: Juan',
    ]);
    expect(summaryLines.join('\n')).not.toContain('PRIVADO');
  });

  it('respeta la visibilidad: un campo privado no se imprime', () => {
    const { summaryLines } = buildQrContent(
      profile,
      setFieldVisibility(DEFAULT_VISIBILITY, 'allergies', false),
      publication,
      BASE,
    );
    expect(summaryLines.join('\n')).not.toContain('Alergias');
  });

  describe('needsReprint', () => {
    const signature = (p: typeof profile, pub: Publication = publication) =>
      buildQrContent(p, DEFAULT_VISIBILITY, pub, BASE).printSignature;

    it('no avisa si nunca se imprimió', () => {
      expect(needsReprint(publication, signature(profile))).toBe(false);
    });

    it('avisa cuando cambian los datos vitales impresos', () => {
      const printed = { ...publication, printedQrText: signature(profile) };
      expect(needsReprint(printed, signature(profile))).toBe(false);
      expect(
        needsReprint(printed, signature({ ...profile, allergies: ['Penicilina', 'Látex'] })),
      ).toBe(true);
    });

    it('avisa cuando cambia el link (QR regenerado)', () => {
      const printed = { ...publication, printedQrText: signature(profile) };
      const rotated = { ...publication, cardId: 'Zzz999Zzz999Zzz999Zzz9' };
      expect(needsReprint(printed, signature(profile, rotated))).toBe(true);
    });
  });
});
