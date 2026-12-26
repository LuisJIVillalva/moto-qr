import { BATCH_NAME_PATTERN, batchRequestSchema, generateCardId } from '@moto-qr/shared';

export interface BatchSummary {
  batch: string;
  createdAt: string;
  total: number;
  unclaimed: number;
  active: number;
  revoked: number;
}

export interface BatchCardItem {
  cardId: string;
  status: 'unclaimed' | 'active' | 'revoked';
}

export type AdminAuthResult = { ok: true } | { ok: false; status: 401 | 403 };

export interface AdminBatchesDeps {
  checkAdmin: () => Promise<AdminAuthResult>;
  listBatches: () => Promise<BatchSummary[]>;
  createBatch: (batch: string, cardIds: string[]) => Promise<{ conflict?: boolean }>;
  getBatchCards: (batch: string) => Promise<BatchCardItem[]>;
  newCardId?: () => string;
}

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
} as const;

const jsonResponse = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

const deny = (status: 401 | 403): Response =>
  jsonResponse(status, { error: status === 401 ? 'unauthorized' : 'forbidden' });

/** GET /api/admin/batches: lista lotes con contadores agregados (sin datos médicos ni emails). */
export const handleListBatches = async (deps: AdminBatchesDeps): Promise<Response> => {
  const auth = await deps.checkAdmin();
  if (!auth.ok) return deny(auth.status);
  try {
    const batches = await deps.listBatches();
    return jsonResponse(200, { batches });
  } catch {
    return jsonResponse(500, { error: 'internal_error' });
  }
};

/** POST /api/admin/batches: valida parámetros, genera N card_id opacos e inserta el lote. */
export const handleCreateBatch = async (
  request: Request,
  deps: AdminBatchesDeps,
): Promise<Response> => {
  const auth = await deps.checkAdmin();
  if (!auth.ok) return deny(auth.status);

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse(400, { error: 'invalid_json' });
  }

  const parsed = batchRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(400, {
      error: 'validation_error',
      issues: parsed.error.issues.map((i) => i.message),
    });
  }

  const makeId = deps.newCardId ?? generateCardId;
  const uniqueIds = new Set<string>();
  while (uniqueIds.size < parsed.data.count) {
    uniqueIds.add(makeId());
  }
  const cardIds = Array.from(uniqueIds);

  try {
    const result = await deps.createBatch(parsed.data.batch, cardIds);
    if (result.conflict) {
      return jsonResponse(409, { error: 'batch_already_exists' });
    }
    return jsonResponse(201, { batch: parsed.data.batch, cardIds });
  } catch {
    return jsonResponse(500, { error: 'internal_error' });
  }
};

/** GET /api/admin/batches/[batch]/cards: devuelve solo cardId y status para re-descargar el .zip. */
export const handleGetBatchCards = async (
  rawBatch: string,
  deps: AdminBatchesDeps,
): Promise<Response> => {
  const auth = await deps.checkAdmin();
  if (!auth.ok) return deny(auth.status);

  const batch = rawBatch.trim().toLowerCase();
  if (!BATCH_NAME_PATTERN.test(batch)) {
    return jsonResponse(400, { error: 'invalid_batch' });
  }

  try {
    const cards = await deps.getBatchCards(batch);
    if (cards.length === 0) {
      return jsonResponse(404, { error: 'batch_not_found' });
    }
    return jsonResponse(200, { batch, cards });
  } catch {
    return jsonResponse(500, { error: 'internal_error' });
  }
};
