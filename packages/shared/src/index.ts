/**
 * Dominio compartido de MotoQR: esquemas de la ficha, visibilidad por campo,
 * proyección pública, codificación del QR e identificador del link.
 * Código puro y sin dependencias de UI: lo consumen la app, la web y el backend.
 */
export const APP_NAME = 'MotoQR';

export * from './profile/schema';
export * from './profile/visibility';
export * from './profile/projection';
export * from './qr/vital-summary';
export * from './card-id/card-id';
export * from './theme/palette';
