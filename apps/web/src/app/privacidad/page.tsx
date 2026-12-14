import type { Metadata } from 'next';

import { formatBirthDate } from '@/lib/format';
import { buildPrivacySections, isPrivacyDraft, PRIVACY_UPDATED_AT } from '@/lib/privacy-policy';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Política de privacidad – MotoQR',
  description:
    'Qué datos médicos y de cuenta trata MotoQR, dónde se guardan y cómo ejercer tus derechos según la Ley 25.326.',
  robots: { index: true, follow: true },
};

export default function PrivacyPolicyPage() {
  const sections = buildPrivacySections();
  const draft = isPrivacyDraft();

  return (
    <main>
      <header className="policy-header">
        <p className="policy-brand">MotoQR</p>
        <h1>Política de privacidad</h1>
        <p className="policy-meta" data-testid="policy-updated-at">
          Última actualización: {formatBirthDate(PRIVACY_UPDATED_AT)}
        </p>
      </header>

      {draft && (
        <aside className="draft-banner" role="note" data-testid="draft-notice">
          <strong>Borrador pendiente de revisión:</strong> este texto está pendiente de completar
          los datos del responsable y/o de revisión legal antes del lanzamiento definitivo.
        </aside>
      )}

      {sections.map((section) => (
        <section
          key={section.id}
          className="policy-section"
          aria-labelledby={`heading-${section.id}`}
          data-testid={`section-${section.id}`}
        >
          <h2 id={`heading-${section.id}`}>{section.title}</h2>
          {section.paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
          {section.bullets && section.bullets.length > 0 && (
            <ul className="policy-list">
              {section.bullets.map((bullet, index) => (
                <li key={index}>{bullet}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <footer>
        <p>
          MotoQR no reemplaza la evaluación médica profesional. Ante una emergencia llamá al 107
          (SAME) o al 911.
        </p>
      </footer>
    </main>
  );
}
