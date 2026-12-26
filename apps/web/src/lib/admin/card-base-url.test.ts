import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveCardBaseUrl } from './card-base-url.ts';

await describe('resolveCardBaseUrl', async () => {
  await it('acepta un dominio HTTPS y http solo en local', () => {
    assert.equal(
      resolveCardBaseUrl('https://moto-qr-phi.vercel.app/'),
      'https://moto-qr-phi.vercel.app',
    );
    assert.equal(resolveCardBaseUrl('http://127.0.0.1:3000'), 'http://127.0.0.1:3000');
  });

  await it('rechaza valores ausentes, inseguros o que no son un dominio', () => {
    for (const raw of [
      undefined,
      '',
      '  ',
      'moto-qr.app',
      'http://moto-qr.app',
      'https://moto-qr.app/e/',
    ]) {
      assert.equal(resolveCardBaseUrl(raw), null);
    }
  });
});
