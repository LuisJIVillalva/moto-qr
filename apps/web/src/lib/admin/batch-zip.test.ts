import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import JSZip from 'jszip';

import { buildBatchManifestCsv, buildBatchZipBytes, cardUrlFor } from './batch-zip.ts';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

await describe('batch-zip', async () => {
  const baseUrl = 'https://moto-qr-phi.vercel.app/';
  const ids: readonly [string, string] = ['3fK9xQ2LmP7vR1tZ8bN4cD', '9zK2xQ7LmP1vR8tZ3bN4cE'];

  await it('arma manifest.csv con card_id, batch y URL normalizada', () => {
    assert.equal(cardUrlFor(baseUrl, ids[0]), `https://moto-qr-phi.vercel.app/e/${ids[0]}`);
    const csv = buildBatchManifestCsv('lote-01', ids, baseUrl);
    const lines = csv.trim().split('\n');
    assert.equal(lines[0], 'card_id,batch,url');
    assert.equal(lines[1], `${ids[0]},lote-01,https://moto-qr-phi.vercel.app/e/${ids[0]}`);
    assert.equal(lines[2], `${ids[1]},lote-01,https://moto-qr-phi.vercel.app/e/${ids[1]}`);
  });

  await it('genera un .zip con SVG negro sobre blanco, PNG válido de alta res y manifest.csv', async () => {
    const bytes = await buildBatchZipBytes({ batch: 'lote-01', cardIds: ids, baseUrl });
    const zip = await JSZip.loadAsync(bytes);

    const fileNames = Object.keys(zip.files).sort();
    assert.deepEqual(fileNames, [
      `${ids[0]}.png`,
      `${ids[0]}.svg`,
      `${ids[1]}.png`,
      `${ids[1]}.svg`,
      'manifest.csv',
    ]);

    const svg = await zip.file(`${ids[0]}.svg`)?.async('string');
    assert.ok(svg);
    assert.match(svg, /<svg/i);
    assert.match(svg, /#ffffff/i);
    assert.match(svg, /#000000/i);

    const png = await zip.file(`${ids[0]}.png`)?.async('uint8array');
    assert.ok(png);
    assert.deepEqual(Array.from(png.slice(0, 8)), PNG_SIGNATURE);
    // Ancho y alto en el header IHDR del PNG (bytes 16..23): cuadrado en alta resolución (≈1024 px).
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    assert.equal(width, height);
    assert.ok(width >= 900 && width <= 1024, `Ancho inesperado: ${String(width)}`);
  });
});
