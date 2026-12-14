import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getPublicCard } from '@/lib/card-api';
import { bloodTypeLabel, formatBirthDate, formatDateTime, organDonorLabel } from '@/lib/format';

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
          {card.allergies !== undefined && (
            <>
              <dt>Alergias</dt>
              <dd data-testid="allergies">{allergies ?? 'No registradas'}</dd>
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
        </p>
      </footer>
    </main>
  );
}
