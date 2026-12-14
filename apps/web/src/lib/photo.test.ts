import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { computeSquareCrop, hasExifMarker, MAX_PHOTO_SIDE } from './photo.ts';

await describe('photo helpers', async () => {
  await it('calcula recorte cuadrado centrado respetando el lado máximo', () => {
    assert.deepEqual(computeSquareCrop(1200, 800), {
      sx: 200,
      sy: 0,
      size: 800,
      targetSize: MAX_PHOTO_SIDE,
    });
    assert.deepEqual(computeSquareCrop(300, 500), {
      sx: 0,
      sy: 100,
      size: 300,
      targetSize: 300,
    });
    assert.throws(() => computeSquareCrop(0, 100));
  });

  await it('detecta marcadores APP1 Exif en bytes JPEG y confirma su ausencia cuando se limpian', () => {
    const jpegWithExif = new Uint8Array([
      0xff,
      0xd8, // SOI
      0xff,
      0xe1,
      0x00,
      0x0a, // APP1 length 10
      0x45,
      0x78,
      0x69,
      0x66,
      0x00,
      0x00, // "Exif\0\0"
      0x01,
      0x02,
      0xff,
      0xd9, // EOI
    ]);
    const cleanJpeg = new Uint8Array([
      0xff,
      0xd8, // SOI
      0xff,
      0xe0,
      0x00,
      0x08, // APP0 JFIF
      0x4a,
      0x46,
      0x49,
      0x46,
      0x00,
      0x01,
      0xff,
      0xd9, // EOI
    ]);

    assert.equal(hasExifMarker(jpegWithExif), true);
    assert.equal(hasExifMarker(cleanJpeg), false);
    assert.equal(hasExifMarker(new Uint8Array([0x00, 0x01])), false);
  });
});
