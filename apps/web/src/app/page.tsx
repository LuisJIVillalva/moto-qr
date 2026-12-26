import Link from 'next/link';

export default function HomePage() {
  return (
    <main>
      <header className="policy-header">
        <p className="policy-brand">MotoQR</p>
        <h1>Ficha médica de emergencia para motociclistas</h1>
      </header>

      <section className="card-panel">
        <h2>¿Compraste un sticker MotoQR?</h2>
        <p>
          Abrí el paquete cerrado, escaneá el código QR con la cámara de tu celular, iniciá sesión
          con Google y cargá tus datos vitales. Desde ese momento, el mismo sticker muestra tu ficha
          de emergencia a cualquier rescatista sin necesidad de instalar apps.
        </p>
        <div className="button-row">
          <Link href="/mi-ficha" className="btn btn-primary">
            Ir a Mi ficha
          </Link>
        </div>
      </section>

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
