import Link from 'next/link';

/**
 * Misma página para ficha inexistente, revocada o id inválido:
 * no debe permitir distinguir un caso del otro.
 */
export default function CardNotAvailable() {
  return (
    <main>
      <h1 className="banner">Ficha no disponible</h1>
      <p>Esta ficha de emergencia no está disponible.</p>
      <p>
        <strong>Si es una emergencia, llamá al 107 (SAME) o al 911.</strong>
      </p>
      <footer>
        <p className="footer-links">
          <Link href="/privacidad">Política de privacidad</Link>
        </p>
      </footer>
    </main>
  );
}
