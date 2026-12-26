/** Aviso de que falló una lectura: no debe confundirse con "no hay datos". */
export function LoadError({ message }: { message: string }) {
  return (
    <section className="card-panel" role="alert" data-testid="load-error">
      <p>{message} Recargá la página en unos minutos para volver a intentar.</p>
    </section>
  );
}
