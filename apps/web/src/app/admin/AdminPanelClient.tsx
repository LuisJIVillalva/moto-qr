'use client';

import { BATCH_NAME_PATTERN, MAX_BATCH_SIZE } from '@moto-qr/shared';
import { useState, type SyntheticEvent } from 'react';

import { buildBatchZipBytes } from '@/lib/admin/batch-zip';
import type { BatchSummary } from '@/lib/admin/batches-handler';
import { formatDateTime } from '@/lib/format';
import { createBrowserSupabaseClient } from '@/lib/supabase/browser';

interface AdminPanelClientProps {
  initialBatches: BatchSummary[];
  operatorEmail: string;
  /** Dominio que se imprime en los QRs, o null si no está bien configurado. */
  cardBaseUrl: string | null;
}

const triggerDownload = (bytes: Uint8Array<ArrayBuffer>, filename: string): void => {
  const blob = new Blob([bytes], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};

export function AdminPanelClient({
  initialBatches,
  operatorEmail,
  cardBaseUrl,
}: AdminPanelClientProps) {
  const [batches, setBatches] = useState<BatchSummary[]>(initialBatches);
  const [batchName, setBatchName] = useState('');
  const [count, setCount] = useState('50');
  const [busy, setBusy] = useState(false);
  const [downloadingBatch, setDownloadingBatch] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshBatches = async () => {
    const res = await fetch('/api/admin/batches', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { batches: BatchSummary[] };
      setBatches(data.batches);
    }
  };

  const handleCreate = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (cardBaseUrl === null) return;
    setError(null);
    setStatusMessage(null);

    const normalized = batchName.trim().toLowerCase();
    const numericCount = Number.parseInt(count, 10);
    if (!BATCH_NAME_PATTERN.test(normalized)) {
      setError('El nombre del lote solo puede usar letras minúsculas, números, "-" y "_".');
      return;
    }
    if (!Number.isInteger(numericCount) || numericCount < 1 || numericCount > MAX_BATCH_SIZE) {
      setError(`La cantidad debe estar entre 1 y ${String(MAX_BATCH_SIZE)}.`);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch('/api/admin/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batch: normalized, count: numericCount }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        if (response.status === 409 || body.error === 'batch_already_exists') {
          setError(`Ya existe un lote llamado "${normalized}". Elegí otro nombre.`);
        } else if (response.status === 403) {
          setError('Tu cuenta no tiene permisos de operador.');
        } else {
          setError('No se pudo crear el lote. Verificá los datos e intentá nuevamente.');
        }
        return;
      }

      const created = (await response.json()) as { batch: string; cardIds: string[] };
      setStatusMessage(
        `Lote "${created.batch}" guardado (${String(created.cardIds.length)} QRs). Generando .zip…`,
      );
      const zipBytes = await buildBatchZipBytes({
        batch: created.batch,
        cardIds: created.cardIds,
        baseUrl: cardBaseUrl,
      });
      triggerDownload(zipBytes, `${created.batch}.zip`);
      setBatchName('');
      setStatusMessage(
        `Descargado ${created.batch}.zip con ${String(created.cardIds.length)} QRs.`,
      );
      await refreshBatches();
    } catch {
      setError('Ocurrió un error inesperado al generar el paquete .zip.');
    } finally {
      setBusy(false);
    }
  };

  const handleRedownload = async (batch: string) => {
    if (cardBaseUrl === null) return;
    setError(null);
    setStatusMessage(null);
    setDownloadingBatch(batch);
    try {
      const response = await fetch(`/api/admin/batches/${encodeURIComponent(batch)}/cards`, {
        cache: 'no-store',
      });
      if (!response.ok) {
        setError(`No pudimos obtener los códigos del lote "${batch}".`);
        return;
      }
      const data = (await response.json()) as {
        batch: string;
        cards: { cardId: string; status: string }[];
      };
      const zipBytes = await buildBatchZipBytes({
        batch: data.batch,
        cardIds: data.cards.map((c) => c.cardId),
        baseUrl: cardBaseUrl,
      });
      triggerDownload(zipBytes, `${data.batch}.zip`);
      setStatusMessage(`Re-descargado ${data.batch}.zip (${String(data.cards.length)} QRs).`);
    } catch {
      setError('No se pudo armar el paquete .zip para re-descarga.');
    } finally {
      setDownloadingBatch(null);
    }
  };

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    window.location.href = '/admin';
  };

  return (
    <div>
      <div className="panel-toolbar">
        <p className="policy-meta">Operador: {operatorEmail}</p>
        <button type="button" className="btn btn-secondary" onClick={() => void handleSignOut()}>
          Cerrar sesión
        </button>
      </div>

      <section className="card-panel" aria-labelledby="new-batch-title">
        <h2 id="new-batch-title">Generar nuevo lote</h2>
        <p className="muted-copy">
          Crea códigos sin activar en Supabase y descarga un <code>.zip</code> con los archivos SVG,
          PNG (1024×1024, nivel H) y <code>manifest.csv</code> listos para imprenta.
        </p>
        {cardBaseUrl === null ? (
          <p className="field-error" role="alert">
            No se pueden generar ni descargar QRs: falta configurar NEXT_PUBLIC_CARD_BASE_URL con el
            dominio HTTPS definitivo de MotoQR.
          </p>
        ) : (
          <p>
            Los QRs van a abrir <strong>{cardBaseUrl}</strong>. Verificá que sea el dominio
            definitivo antes de imprimir.
          </p>
        )}

        <form onSubmit={(e) => void handleCreate(e)} className="form-stack">
          <div className="field">
            <label htmlFor="batch-name">Nombre del lote</label>
            <input
              id="batch-name"
              type="text"
              value={batchName}
              onChange={(e) => {
                setBatchName(e.target.value);
              }}
              placeholder="lote-2026-01"
              required
              disabled={busy}
            />
          </div>

          <div className="field">
            <label htmlFor="batch-count">Cantidad de QRs (1 a {MAX_BATCH_SIZE})</label>
            <input
              id="batch-count"
              type="number"
              min={1}
              max={MAX_BATCH_SIZE}
              value={count}
              onChange={(e) => {
                setCount(e.target.value);
              }}
              required
              disabled={busy}
            />
          </div>

          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          {statusMessage && (
            <p className="status-banner" role="status">
              {statusMessage}
            </p>
          )}

          <button type="submit" className="btn btn-primary" disabled={busy || cardBaseUrl === null}>
            {busy ? 'Generando lote…' : 'Generar lote y descargar .zip'}
          </button>
        </form>
      </section>

      <section className="card-panel" aria-labelledby="batches-list-title">
        <h2 id="batches-list-title">Lotes emitidos</h2>
        {batches.length === 0 ? (
          <p className="muted-copy">Todavía no se generó ningún lote.</p>
        ) : (
          <ul className="batch-list">
            {batches.map((item) => (
              <li key={item.batch} className="batch-item">
                <div>
                  <strong>{item.batch}</strong>
                  <p className="policy-meta">{formatDateTime(item.createdAt)}</p>
                  <p className="batch-stats">
                    <span>{item.total} total</span>
                    <span>{item.unclaimed} sin activar</span>
                    <span>{item.active} activos</span>
                    <span>{item.revoked} revocados</span>
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={cardBaseUrl === null || downloadingBatch === item.batch}
                  onClick={() => void handleRedownload(item.batch)}
                >
                  {downloadingBatch === item.batch ? 'Armando .zip…' : 'Descargar .zip'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
