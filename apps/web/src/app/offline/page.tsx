import type { Metadata } from 'next';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Sin conexión – MotoQR',
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main data-testid="offline-page">
      <header className="policy-header">
        <p className="policy-brand">MotoQR</p>
        <h1>Sin conexión a internet</h1>
      </header>
      <section className="card-panel">
        <p>
          Necesitás conexión a internet para abrir una ficha de emergencia o editar tus datos en
          MotoQR. Apenas recuperes señal, recargá la página.
        </p>
        <p>
          <strong>Si es una emergencia, llamá al 107 (SAME) o al 911.</strong>
        </p>
      </section>
    </main>
  );
}
