/**
 * Dominio compartido de MotoQR: esquemas de la ficha médica minimizada,
 * validación de lotes, identificador opaco del link y paleta de marca.
 * Código puro y sin dependencias de UI: lo consumen la web y el backend.
 */
export const APP_NAME = 'MotoQR';

export * from './profile/schema.ts';
export * from './card-id/card-id.ts';
export * from './theme/palette.ts';
