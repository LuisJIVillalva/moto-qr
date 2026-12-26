import type { BloodType, OrganDonor } from '@moto-qr/shared';

const TIME_ZONE = 'America/Argentina/Buenos_Aires';

export const bloodTypeLabel = (bloodType: BloodType): string =>
  bloodType === 'unknown' ? 'Desconocido' : bloodType;

export const organDonorLabel = (value: OrganDonor): string =>
  ({ yes: 'Sí', no: 'No', unspecified: 'No especificado' })[value];

/** Fecha y hora legibles en español (Argentina). */
export const formatDateTime = (iso: string): string =>
  new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: TIME_ZONE,
  }).format(new Date(iso));

/** Fecha ISO (AAAA-MM-DD) formateada como DD/MM/AAAA sin edad. */
export const formatIsoDate = (isoDate: string): string => {
  const [year, month, day] = isoDate.split('-');
  return `${day ?? ''}/${month ?? ''}/${year ?? ''}`;
};

/** Edad en años a partir de una fecha AAAA-MM-DD. */
export const ageFrom = (birthDate: string, now: Date = new Date()): number => {
  const [year, month, day] = birthDate.split('-').map(Number) as [number, number, number];
  let age = now.getFullYear() - year;
  const beforeBirthday =
    now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day);
  if (beforeBirthday) age -= 1;
  return age;
};

export const formatBirthDate = (birthDate: string): string =>
  `${formatIsoDate(birthDate)} (${String(ageFrom(birthDate))} años)`;
