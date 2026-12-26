import { storedCardSchema, type StoredCard } from '@moto-qr/shared';
import type { Metadata } from 'next';
import Link from 'next/link';

import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { LoadError } from '@/components/LoadError';
import { createServerSupabaseClient, getAuthenticatedUser } from '@/lib/supabase/server';

import { MyCardClient } from './MyCardClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Mi ficha – MotoQR',
  robots: { index: false, follow: false, nocache: true },
};

export default async function MyCardPage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    return (
      <main>
        <header className="policy-header">
          <p className="policy-brand">MotoQR</p>
          <h1>Mi ficha médica</h1>
        </header>
        <section className="card-panel" data-testid="my-card-login">
          <p>
            Iniciá sesión con tu cuenta de Google para editar tus datos de emergencia, cambiar tu
            foto o borrar tu ficha.
          </p>
          <GoogleSignInButton nextPath="/mi-ficha" />
        </section>
        <footer>
          <p className="footer-links">
            <Link href="/privacidad">Política de privacidad</Link>
          </p>
        </footer>
      </main>
    );
  }

  let activeCard: { cardId: string; card: StoredCard } | null = null;
  let loadFailed = false;
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('public_cards')
      .select('card_id, payload')
      .eq('owner', user.id)
      .eq('status', 'active')
      .maybeSingle<{ card_id: string; payload: unknown }>();
    loadFailed = error !== null;
    if (data) {
      const parsed = storedCardSchema.safeParse(data.payload);
      if (parsed.success) {
        activeCard = { cardId: data.card_id, card: parsed.data };
      } else {
        loadFailed = true;
      }
    }
  }

  return (
    <main>
      <header className="policy-header">
        <p className="policy-brand">MotoQR</p>
        <h1>Mi ficha médica</h1>
      </header>
      {loadFailed ? (
        <LoadError message="No pudimos cargar tu ficha. Tu MotoQR no cambió." />
      ) : (
        <MyCardClient
          userId={user.id}
          userEmail={user.email ?? 'Tu cuenta'}
          activeCard={activeCard}
        />
      )}
      <footer>
        <p className="footer-links">
          <Link href="/privacidad">Política de privacidad</Link>
        </p>
      </footer>
    </main>
  );
}
