/**
 * Valida la ruta `next` del callback OAuth para impedir redirecciones abiertas.
 * Solo acepta rutas relativas internas que comiencen con una única `/`.
 */
export const sanitizeNextPath = (
  raw: string | null | undefined,
  fallback = '/mi-ficha',
): string => {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (/[\r\n]/.test(trimmed)) return fallback;
  try {
    const parsed = new URL(trimmed, 'https://motoqr.local');
    if (parsed.origin !== 'https://motoqr.local') return fallback;
    // Al normalizar, `/.//sitio.com` queda como `//sitio.com`: se valida también el resultado.
    if (parsed.pathname.startsWith('//')) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
};
