/**
 * Dominio que se imprime en los QRs. Devuelve null si falta o no sirve: un sticker impreso no
 * se puede corregir, así que nunca se usa como reemplazo el dominio donde está abierto el panel.
 * Solo se acepta http en la computadora local, para desarrollo.
 */
export const resolveCardBaseUrl = (raw: string | undefined): string | null => {
  if (!raw?.trim()) return null;
  try {
    const url = new URL(raw.trim());
    const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal)) return null;
    if (url.pathname !== '/' || url.search || url.hash || url.username) return null;
    return url.origin;
  } catch {
    return null;
  }
};
