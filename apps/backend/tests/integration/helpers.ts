import { execFileSync } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import { resolve } from 'node:path';

import {
  CONSENT_VERSION,
  emergencyCardSchema,
  generateCardId,
  type EmergencyCard,
} from '@moto-qr/shared';
import { createClient } from '@supabase/supabase-js';

interface LocalEnv {
  apiUrl: string;
  functionsUrl: string;
  anonKey: string;
  serviceRoleKey: string;
}

/**
 * Lee URL y claves del stack local con `supabase status`, salvo que vengan por
 * variables de entorno (SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY).
 */
const loadEnv = (): LocalEnv => {
  const fromEnv = {
    url: process.env.SUPABASE_URL,
    anon: process.env.SUPABASE_ANON_KEY,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  if (fromEnv.url && fromEnv.anon && fromEnv.service) {
    return {
      apiUrl: fromEnv.url,
      functionsUrl: `${fromEnv.url}/functions/v1`,
      anonKey: fromEnv.anon,
      serviceRoleKey: fromEnv.service,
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
  const serviceRoleKey = status.SECRET_KEY ?? status.SERVICE_ROLE_KEY;
  if (!apiUrl || !anonKey || !serviceRoleKey) {
    throw new Error('`supabase status` no devolvió las claves requeridas');
  }
  return {
    apiUrl,
    functionsUrl: status.FUNCTIONS_URL ?? `${apiUrl}/functions/v1`,
    anonKey,
    serviceRoleKey,
  };
};

export const env = loadEnv();

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

/** Cliente sin sesión (rol anon). */
export const anonClient = () => createClient(env.apiUrl, env.anonKey, clientOptions);

/** Cliente privilegiado (solo para simular el servidor / admin RPCs en tests). */
export const serviceClient = () => createClient(env.apiUrl, env.serviceRoleKey, clientOptions);

/** Crea un usuario autenticado nuevo (simula una cuenta de Google del comprador). */
export const newUser = async (): Promise<{
  client: ReturnType<typeof anonClient>;
  userId: string;
  email: string;
}> => {
  const email = `rider-${randomBytes(6).toString('hex')}@example.com`;
  const password = `Pw!${randomBytes(12).toString('hex')}`;
  const admin = serviceClient();
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created.error) throw created.error;

  const client = anonClient();
  const signedIn = await client.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;
  return { client, userId: signedIn.data.user.id, email };
};

/** Emite un lote de QRs `unclaimed` en Supabase usando service_role. */
export const issueBatch = async (
  count = 1,
  batchName = `lote-${randomBytes(5).toString('hex')}`,
): Promise<{ batch: string; cardIds: string[] }> => {
  const cardIds = Array.from({ length: count }, () => generateCardId());
  const { error } = await serviceClient().rpc('create_qr_batch', {
    p_batch: batchName,
    p_card_ids: cardIds,
  });
  if (error) throw error;
  return { batch: batchName, cardIds };
};

/** Emite un único QR `unclaimed` y devuelve su `card_id`. */
export const issueUnclaimedCard = async (): Promise<string> => {
  const { cardIds } = await issueBatch(1);
  const first = cardIds[0];
  if (!first) throw new Error('El lote no devolvió ningún card_id');
  return first;
};

/** Ficha médica válida y minimizada, generada con el dominio compartido. */
export const sampleCard = (bloodType: 'O+' | 'A-' = 'O+'): EmergencyCard =>
  emergencyCardSchema.parse({
    displayName: 'Juan Pérez',
    bloodType,
    allergies: ['Penicilina'],
    contacts: [{ name: 'María', relationship: 'esposa', phone: '+5491155550000' }],
  });

export const defaultConsentVersion = CONSENT_VERSION;

export const newCardId = (): string => generateCardId();

/** IP de documentación (RFC 5737) distinta en cada llamada, para aislar el rate limiting. */
export const randomIp = (): string =>
  `203.0.${String(randomInt(0, 255))}.${String(randomInt(1, 255))}`;

/** GET a la función pública, como lo haría la ficha web. */
export const getCard = (cardId: string, ip: string = randomIp()): Promise<Response> =>
  fetch(`${env.functionsUrl}/card/${cardId}`, { headers: { 'x-forwarded-for': ip } });
