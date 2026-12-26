'use client';

import type { StoredCard } from '@moto-qr/shared';
import Link from 'next/link';
import { useState } from 'react';

import { EmergencyCardForm } from '@/components/EmergencyCardForm';
import { bloodTypeLabel } from '@/lib/format';
import { createBrowserSupabaseClient } from '@/lib/supabase/browser';

interface MyCardClientProps {
  userId: string;
  userEmail: string;
  activeCard: {
    cardId: string;
    card: StoredCard;
  } | null;
}

export function MyCardClient({ userId, userEmail, activeCard }: MyCardClientProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    window.location.href = '/mi-ficha';
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      // El servidor borra la foto, la ficha y la cuenta; solo responde OK si borró todo.
      const response = await fetch('/api/mi-ficha', { method: 'DELETE' });
      if (!response.ok) {
        setDeleteError('No pudimos borrar todos tus datos. Intentá nuevamente.');
        setDeleting(false);
        return;
      }
      // La cuenta ya no existe: solo queda limpiar la sesión guardada en este navegador.
      await createBrowserSupabaseClient().auth.signOut({ scope: 'local' });
      window.location.href = '/mi-ficha';
    } catch {
      setDeleteError('Error de conexión al borrar tus datos.');
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="panel-toolbar">
        <p className="policy-meta">{userEmail}</p>
        <button type="button" className="btn btn-secondary" onClick={() => void handleSignOut()}>
          Cerrar sesión
        </button>
      </div>

      {!activeCard ? (
        <section className="card-panel" data-testid="no-active-card">
          <h2>Todavía no tenés un MotoQR activo</h2>
          <p>
            Para activar tu ficha, abrí el paquete de tu sticker MotoQR y escaneá el código con la
            cámara de tu celular.
          </p>
        </section>
      ) : (
        <>
          <section className="vital" aria-label="Resumen de emergencia">
            <dl>
              {activeCard.card.bloodType !== undefined && (
                <>
                  <dt>Grupo sanguíneo</dt>
                  <dd className="blood">{bloodTypeLabel(activeCard.card.bloodType)}</dd>
                </>
              )}
              {activeCard.card.allergies && activeCard.card.allergies.length > 0 && (
                <>
                  <dt>Alergias</dt>
                  <dd>{activeCard.card.allergies.join(', ')}</dd>
                </>
              )}
              {activeCard.card.conditions && activeCard.card.conditions.length > 0 && (
                <>
                  <dt>Condiciones críticas</dt>
                  <dd>{activeCard.card.conditions.join(', ')}</dd>
                </>
              )}
            </dl>
            <p className="footer-links">
              <Link href={`/e/${activeCard.cardId}`}>Ver mi ficha pública →</Link>
            </p>
          </section>

          <EmergencyCardForm
            mode="edit"
            cardId={activeCard.cardId}
            userId={userId}
            initialCard={activeCard.card}
          />
        </>
      )}

      <section className="card-panel danger-zone" aria-labelledby="danger-title">
        <h2 id="danger-title">Borrar todos mis datos</h2>
        <p className="muted-copy">
          Elimina inmediatamente tu ficha médica, tu foto y tu cuenta de MotoQR (incluido tu email).
          Si tenés un sticker activo, queda revocado para siempre y no podrá volver a activarse.
        </p>
        {deleteError && (
          <p className="field-error" role="alert">
            {deleteError}
          </p>
        )}
        {!confirmingDelete ? (
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              setConfirmingDelete(true);
            }}
          >
            Borrar todos mis datos
          </button>
        ) : (
          <div className="button-row">
            <button
              type="button"
              className="btn btn-danger"
              disabled={deleting}
              onClick={() => void handleDeleteAll()}
            >
              {deleting ? 'Borrando…' : 'Confirmar borrado permanente'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={deleting}
              onClick={() => {
                setConfirmingDelete(false);
              }}
            >
              Cancelar
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
