import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { UserIdentity } from '@supabase/supabase-js';

import { verifiedGoogleEmail } from './google-email.ts';

const identity = (provider: string, email: string): UserIdentity => ({
  id: '1',
  identity_id: '1',
  user_id: '1',
  provider,
  identity_data: { email },
});
const confirmed = '2026-12-14T12:00:00Z';

await describe('verifiedGoogleEmail', async () => {
  await it('acepta un email confirmado de Google y lo normaliza', () => {
    assert.equal(
      verifiedGoogleEmail({
        email: 'Operador@Example.com',
        email_confirmed_at: confirmed,
        identities: [identity('google', 'operador@example.com')],
      }),
      'operador@example.com',
    );
  });

  await it('rechaza cuentas sin confirmar, sin Google o con otro email de Google', () => {
    const email = 'operador@example.com';
    assert.equal(verifiedGoogleEmail({ email, identities: [identity('google', email)] }), null);
    assert.equal(
      verifiedGoogleEmail({
        email,
        email_confirmed_at: confirmed,
        identities: [identity('email', email)],
      }),
      null,
    );
    assert.equal(
      verifiedGoogleEmail({
        email,
        email_confirmed_at: confirmed,
        identities: [identity('google', 'otra@example.com')],
      }),
      null,
    );
    assert.equal(verifiedGoogleEmail({ email, email_confirmed_at: confirmed }), null);
  });
});
