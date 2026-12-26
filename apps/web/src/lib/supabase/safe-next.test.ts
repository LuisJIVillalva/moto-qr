import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { sanitizeNextPath } from './safe-next.ts';

await describe('sanitizeNextPath', async () => {
  await it('acepta rutas internas válidas', () => {
    assert.equal(sanitizeNextPath('/mi-ficha'), '/mi-ficha');
    assert.equal(sanitizeNextPath('/e/3fK9xQ2LmP7vR1tZ8bN4cD'), '/e/3fK9xQ2LmP7vR1tZ8bN4cD');
    assert.equal(sanitizeNextPath('/admin?tab=lotes'), '/admin?tab=lotes');
  });

  await it('rechaza URLs externas, protocol-relative y saltos de línea', () => {
    for (const malicious of [
      '',
      null,
      undefined,
      'https://evil.example/phish',
      '//evil.example/phish',
      '/\\evil.example',
      '/.//evil.example/phish',
      '/x/..//evil.example/phish',
      '/%2e//evil.example',
      'javascript:alert(1)',
      '/mi-ficha\r\nSet-Cookie: x=1',
    ]) {
      assert.equal(sanitizeNextPath(malicious), '/mi-ficha');
    }
  });
});
