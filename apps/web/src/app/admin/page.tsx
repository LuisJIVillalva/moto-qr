import type { Metadata } from 'next';
import Link from 'next/link';

import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { LoadError } from '@/components/LoadError';
import type { BatchSummary } from '@/lib/admin/batches-handler';
import { resolveCardBaseUrl } from '@/lib/admin/card-base-url';
import { createServiceSupabaseClient, requireAdmin } from '@/lib/supabase/server';

import { AdminPanelClient } from './AdminPanelClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Panel de lotes – MotoQR',
  robots: { index: false, follow: false, nocache: true },
};

interface BatchRow {
  batch: string;
  created_at: string;
  total: number | string;
  unclaimed: number | string;
  active: number | string;
  revoked: number | string;
}

export default async function AdminPage() {
  const auth = await requireAdmin();

  if (!auth.ok && auth.status === 401) {
    return (
      <main>
        <header className="policy-header">
          <p className="policy-brand">MotoQR · Operadores</p>
          <h1>Generación de lotes QR</h1>
        </header>
        <section className="card-panel">
          <p>Iniciá sesión con una cuenta de Google autorizada para generar lotes de stickers.</p>
          <GoogleSignInButton nextPath="/admin" />
        </section>
      </main>
    );
  }

  if (!auth.ok) {
    return (
      <main>
        <header className="policy-header">
          <p className="policy-brand">MotoQR · Operadores</p>
          <h1>Sin acceso</h1>
        </header>
        <section className="card-panel" data-testid="admin-forbidden">
          <p>Tu cuenta de Google no está autorizada para generar lotes de MotoQR.</p>
          <p>
            Si sos motociclista y querés administrar tu ficha médica, ingresá a{' '}
            <Link href="/mi-ficha">Mi ficha</Link>.
          </p>
        </section>
      </main>
    );
  }

  const service = createServiceSupabaseClient();
  const rpcResult = await service.rpc('list_qr_batches');
  const rows = (rpcResult.data ?? []) as BatchRow[];
  const initialBatches: BatchSummary[] = rows.map((row) => ({
    batch: row.batch,
    createdAt: row.created_at,
    total: Number(row.total),
    unclaimed: Number(row.unclaimed),
    active: Number(row.active),
    revoked: Number(row.revoked),
  }));

  const cardBaseUrl = resolveCardBaseUrl(process.env.NEXT_PUBLIC_CARD_BASE_URL);

  return (
    <main>
      <header className="policy-header">
        <p className="policy-brand">MotoQR · Operadores</p>
        <h1>Panel de lotes QR</h1>
      </header>
      {rpcResult.error ? (
        <LoadError message="No pudimos cargar los lotes emitidos." />
      ) : (
        <AdminPanelClient
          initialBatches={initialBatches}
          operatorEmail={auth.email}
          cardBaseUrl={cardBaseUrl}
        />
      )}
    </main>
  );
}
