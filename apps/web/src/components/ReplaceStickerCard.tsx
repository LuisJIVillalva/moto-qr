'use client';

import Link from 'next/link';
import { useState } from 'react';

import { createBrowserSupabaseClient } from '@/lib/supabase/browser';

interface ReplaceStickerCardProps {
  newCardId: string;
  currentCardId: string;
}

export function ReplaceStickerCard({ newCardId, currentCardId }: ReplaceStickerCardProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleReplace = async () => {
    setBusy(true);
    setError(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error: rpcError } = await supabase.rpc('replace_card', {
        p_new_card_id: newCardId,
      });
      if (rpcError) {
        setError('No pudimos reemplazar tu sticker. Verificá que el QR nuevo siga disponible.');
        setBusy(false);
        return;
      }
      window.location.href = `/e/${newCardId}`;
    } catch {
      setError('Error de conexión al reemplazar el sticker.');
      setBusy(false);
    }
  };

  return (
    <section className="card-panel" data-testid="replace-sticker-panel">
      <h2>Ya tenés un MotoQR activo</h2>
      <p>
        Cada cuenta puede tener un único sticker activo. Si perdiste o cambiaste tu casco, podés
        pasar tu ficha médica y tu foto a este sticker nuevo: el anterior (
        <code>{currentCardId.slice(0, 6)}…</code>) quedará revocado permanentemente.
      </p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={() => void handleReplace()}
        >
          {busy ? 'Reemplazando…' : 'Reemplazar mi sticker actual'}
        </button>
        <Link href="/mi-ficha" className="btn btn-secondary">
          Cancelar y volver a Mi ficha
        </Link>
      </div>
    </section>
  );
}
