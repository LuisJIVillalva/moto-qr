import { execFileSync } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { resolve } from 'node:path';

import {
  DEFAULT_VISIBILITY,
  emergencyProfileSchema,
  generateCardId,
  toPublicProjection,
  type PublicProjection,
} from '@moto-qr/shared';
import { createClient } from '@supabase/supabase-js';

interface LocalEnv {
  apiUrl: string;
  functionsUrl: string;
  anonKey: string;
}

/**
 * Lee URL y claves del stack local con `supabase status`, salvo que vengan por
 * variables de entorno (SUPABASE_URL, SUPABASE_ANON_KEY).
 */
const loadEnv = (): LocalEnv => {
  const fromEnv = {
    url: process.env.SUPABASE_URL,
    anon: process.env.SUPABASE_ANON_KEY,
  };
  if (fromEnv.url && fromEnv.anon) {
    return {
      apiUrl: fromEnv.url,
      functionsUrl: `${fromEnv.url}/functions/v1`,
      anonKey: fromEnv.anon,
    };
  }

  let raw: string;
  try {
    const backendRoot = resolve(__dirname, '../..');
    raw = execFileSync(
      resolve(backendRoot, 'node_modules/.bin/supabase'),
      ['status', '-o', 'json'],
      {
        cwd: backendRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    );
  } catch {
    throw new Error(
      'El stack local de Supabase no está corriendo. Ejecutá: pnpm --filter @moto-qr/backend db:start',
    );
  }
  const status = JSON.parse(raw) as Record<string, string | undefined>;
  const apiUrl = status.API_URL;
  const anonKey = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
  if (!apiUrl || !anonKey) throw new Error('`supabase status` no devolvió claves');
  return { apiUrl, functionsUrl: status.FUNCTIONS_URL ?? `${apiUrl}/functions/v1`, anonKey };
};

export const env = loadEnv();

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

/** Cliente sin sesión (rol anon). */
export const anonClient = () => createClient(env.apiUrl, env.anonKey, clientOptions);

/** Crea un usuario anónimo nuevo, como hace la app al publicar por primera vez. */
export const newUser = async (): Promise<{
  client: ReturnType<typeof anonClient>;
  userId: string;
}> => {
  const client = anonClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw error ?? new Error('Sin usuario');
  return { client, userId: data.user.id };
};

/** Proyección pública realista, generada con el dominio compartido. */
export const sampleProjection = (bloodType: 'O+' | 'A-' = 'O+'): PublicProjection =>
  toPublicProjection(
    emergencyProfileSchema.parse({
      displayName: 'Juan Pérez',
      bloodType,
      allergies: ['Penicilina'],
      medications: ['DATO-PRIVADO'],
      contacts: [{ name: 'María', relationship: 'esposa', phone: '+5491155550000' }],
    }),
    DEFAULT_VISIBILITY,
  );

export const newCardId = (): string => generateCardId();

/** IP de documentación (RFC 5737) distinta en cada llamada, para aislar el rate limiting. */
export const randomIp = (): string =>
  `203.0.${String(randomInt(0, 255))}.${String(randomInt(1, 255))}`;

/** GET a la función pública, como lo haría la ficha web. */
export const getCard = (cardId: string, ip: string = randomIp()): Promise<Response> =>
  fetch(`${env.functionsUrl}/card/${cardId}`, { headers: { 'x-forwarded-for': ip } });
