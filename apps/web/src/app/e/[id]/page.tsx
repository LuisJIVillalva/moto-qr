import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { EmergencyCardForm } from '@/components/EmergencyCardForm';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { LoadError } from '@/components/LoadError';
import { ReplaceStickerCard } from '@/components/ReplaceStickerCard';
import { getPublicCard } from '@/lib/card-api';
import { bloodTypeLabel, formatBirthDate, formatDateTime, organDonorLabel } from '@/lib/format';
import { createServerSupabaseClient, getAuthenticatedUser } from '@/lib/supabase/server';

// Siempre se lee la ficha actualizada: nada de caché.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Ficha de emergencia – MotoQR',
  robots: { index: false, follow: false, nocache: true },
};

const visitorIp = async (): Promise<string | undefined> =>
  (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim();

const list = (items: string[] | undefined): string | undefined =>
  items && items.length > 0 ? items.join(', ') : undefined;

export default async function EmergencyCardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getPublicCard(id, await visitorIp());
  if (result.status === 'not_available') notFound();

  if (result.status === 'unclaimed') {
    const user = await getAuthenticatedUser();
    let existingActiveId: string | null = null;
    let lookupFailed = false;

    if (user) {
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase
          .from('public_cards')
          .select('card_id')
          .eq('owner', user.id)
          .eq('status', 'active')
          .maybeSingle<{ card_id: string }>();
        lookupFailed = error !== null;
        existingActiveId = data?.card_id ?? null;
      }
    }

    return (
      <main data-testid="unclaimed-activation">
        <header className="policy-header">
          <p className="policy-brand">MotoQR</p>
          <h1>Activá tu sticker MotoQR</h1>
        </header>

        {!user ? (
          <section className="card-panel">
            <p>
              Este código MotoQR está listo para activar. Iniciá sesión con tu cuenta de Google para
              cargar tu ficha médica de emergencia y poder editarla cuando lo necesites.
            </p>
            <GoogleSignInButton nextPath={`/e/${id}`} />
          </section>
        ) : lookupFailed ? (
          <LoadError message="No pudimos verificar si ya tenés un MotoQR activo." />
        ) : existingActiveId ? (
          <ReplaceStickerCard newCardId={id} currentCardId={existingActiveId} />
        ) : (
          <EmergencyCardForm mode="claim" cardId={id} userId={user.id} />
        )}

        <footer>
          <p>
            MotoQR no reemplaza la evaluación médica profesional. Ante una emergencia llamá al 107
            (SAME) o al 911.
          </p>
          <p className="footer-links">
            <Link href="/privacidad">Política de privacidad</Link>
          </p>
        </footer>
      </main>
    );
  }

  const { card, updatedAt } = result;
  const allergies = list(card.allergies);
  const conditions = list(card.conditions);
  const medications = list(card.medications);

  return (
    <main>
      <header className="hero">
        <h1 className="banner">EMERGENCIA MÉDICA</h1>
        {card.hasPhoto && (
          <img
            className="photo"
            src={`/e/${id}/foto`}
            alt="Foto del titular de la ficha"
            width={88}
            height={88}
            data-testid="photo"
          />
        )}
      </header>

      {/* Lo vital primero: grupo sanguíneo, alergias y condiciones críticas. */}
      <section aria-labelledby="vital-title" data-testid="vital">
        <h2 id="vital-title">Datos vitales</h2>
        <dl className="vital">
          {card.bloodType !== undefined && (
            <>
              <dt>Grupo sanguíneo</dt>
              <dd className="blood" data-testid="blood-type">
                {bloodTypeLabel(card.bloodType)}
              </dd>
            </>
          )}
          {allergies !== undefined && (
            <>
              <dt>Alergias</dt>
              <dd data-testid="allergies">{allergies}</dd>
            </>
          )}
          {conditions !== undefined && (
            <>
              <dt>Condiciones críticas</dt>
              <dd data-testid="conditions">{conditions}</dd>
            </>
          )}
        </dl>
      </section>

      {card.contacts.length > 0 && (
        <section aria-labelledby="contacts-title" data-testid="contacts">
          <h2 id="contacts-title">Contactos de emergencia</h2>
          <ul className="contacts">
            {card.contacts.map((contact) => (
              <li key={contact.phone}>
                <a className="call" href={`tel:${contact.phone}`}>
                  <span>
                    Llamar a {contact.name}
                    {contact.relationship && <small>{contact.relationship}</small>}
                  </span>
                  <span aria-hidden="true">📞</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="details-title" data-testid="details">
        <h2 id="details-title">Otros datos</h2>
        <dl className="details">
          {card.displayName !== undefined && (
            <>
              <dt>Nombre</dt>
              <dd>{card.displayName}</dd>
            </>
          )}
          {card.birthDate !== undefined && (
            <>
              <dt>Fecha de nacimiento</dt>
              <dd>{formatBirthDate(card.birthDate)}</dd>
            </>
          )}
          {medications !== undefined && (
            <>
              <dt>Medicación habitual</dt>
              <dd>{medications}</dd>
            </>
          )}
          {card.insurance !== undefined && (
            <>
              <dt>Cobertura médica</dt>
              <dd>
                {card.insurance.provider}
                {card.insurance.memberNumber && ` – Afiliado ${card.insurance.memberNumber}`}
              </dd>
            </>
          )}
          {card.organDonor !== undefined && (
            <>
              <dt>Donante de órganos</dt>
              <dd>{organDonorLabel(card.organDonor)}</dd>
            </>
          )}
          {card.notes !== undefined && (
            <>
              <dt>Observaciones</dt>
              <dd>{card.notes}</dd>
            </>
          )}
        </dl>
      </section>

      <footer>
        <p data-testid="updated-at">Última actualización: {formatDateTime(updatedAt)}</p>
        <p data-testid="disclaimer">
          Información cargada por el titular. No reemplaza la evaluación médica profesional. Ante
          una emergencia llamá al 107 (SAME) o al 911.
        </p>
        <p className="footer-links">
          <Link href="/privacidad">Política de privacidad</Link>
          <span aria-hidden="true"> · </span>
          <Link href="/mi-ficha" data-testid="owner-edit-link">
            ¿Sos el titular? Editar mi ficha
          </Link>
        </p>
      </footer>
    </main>
  );
}
