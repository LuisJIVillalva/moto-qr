import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isValidCardId } from '@moto-qr/shared';

import {
  handleCreateBatch,
  handleGetBatchCards,
  handleListBatches,
  type AdminBatchesDeps,
} from './batches-handler.ts';

const makeDeps = (overrides: Partial<AdminBatchesDeps> = {}): AdminBatchesDeps => ({
  checkAdmin: () => Promise.resolve({ ok: true }),
  listBatches: () =>
    Promise.resolve([
      {
        batch: 'lote-01',
        createdAt: '2026-12-14T10:00:00.000Z',
        total: 50,
        unclaimed: 38,
        active: 12,
        revoked: 0,
      },
    ]),
  createBatch: () => Promise.resolve({}),
  getBatchCards: () =>
    Promise.resolve([
      { cardId: '3fK9xQ2LmP7vR1tZ8bN4cD', status: 'unclaimed' },
      { cardId: '9zK2xQ7LmP1vR8tZ3bN4cE', status: 'active' },
    ]),
  ...overrides,
});

const postJson = (body: unknown) =>
  new Request('http://localhost/api/admin/batches', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

await describe('admin batches handlers', async () => {
  await it('rechaza con 401 sin sesión y 403 a usuario común o admin revocado', async () => {
    const unauthDeps = makeDeps({ checkAdmin: () => Promise.resolve({ ok: false, status: 401 }) });
    const forbiddenDeps = makeDeps({
      checkAdmin: () => Promise.resolve({ ok: false, status: 403 }),
    });

    assert.equal((await handleListBatches(unauthDeps)).status, 401);
    assert.equal(
      (await handleCreateBatch(postJson({ batch: 'lote-02', count: 5 }), unauthDeps)).status,
      401,
    );
    assert.equal((await handleGetBatchCards('lote-01', unauthDeps)).status, 401);

    assert.equal((await handleListBatches(forbiddenDeps)).status, 403);
    assert.equal(
      (await handleCreateBatch(postJson({ batch: 'lote-02', count: 5 }), forbiddenDeps)).status,
      403,
    );
    assert.equal((await handleGetBatchCards('lote-01', forbiddenDeps)).status, 403);
  });

  await it('crea un lote válido con card_ids opacos de 128 bits (201)', async () => {
    let savedBatch = '';
    let savedIds: string[] = [];
    const deps = makeDeps({
      createBatch: (batch, cardIds) => {
        savedBatch = batch;
        savedIds = cardIds;
        return Promise.resolve({});
      },
    });

    const res = await handleCreateBatch(postJson({ batch: 'Lote-02', count: 10 }), deps);
    assert.equal(res.status, 201);
    const body = (await res.json()) as { batch: string; cardIds: string[] };
    assert.equal(body.batch, 'lote-02');
    assert.equal(body.cardIds.length, 10);
    assert.equal(savedBatch, 'lote-02');
    assert.deepEqual(savedIds, body.cardIds);
    for (const id of body.cardIds) {
      assert.equal(isValidCardId(id), true);
    }
  });

  await it('rechaza parámetros inválidos (400) y lote duplicado (409)', async () => {
    const deps = makeDeps();
    assert.equal(
      (await handleCreateBatch(postJson({ batch: 'lote malo', count: 5 }), deps)).status,
      400,
    );
    assert.equal(
      (await handleCreateBatch(postJson({ batch: 'lote-03', count: 0 }), deps)).status,
      400,
    );
    assert.equal(
      (await handleCreateBatch(postJson({ batch: 'lote-03', count: 201 }), deps)).status,
      400,
    );

    const conflictDeps = makeDeps({
      createBatch: () => Promise.resolve({ conflict: true }),
    });
    assert.equal(
      (await handleCreateBatch(postJson({ batch: 'lote-01', count: 5 }), conflictDeps)).status,
      409,
    );
  });

  await it('lista lotes con contadores y cards del lote sin exponer datos médicos ni emails', async () => {
    const deps = makeDeps();
    const listRes = await handleListBatches(deps);
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as { batches: { batch: string; total: number }[] };
    const firstBatch = listBody.batches[0];
    assert.ok(firstBatch);
    assert.equal(firstBatch.batch, 'lote-01');
    assert.equal(firstBatch.total, 50);

    const cardsRes = await handleGetBatchCards('lote-01', deps);
    assert.equal(cardsRes.status, 200);
    const cardsBody = (await cardsRes.json()) as {
      batch: string;
      cards: { cardId: string; status: string }[];
    };
    assert.equal(cardsBody.cards.length, 2);
    const first = cardsBody.cards[0];
    assert.ok(first);
    assert.deepEqual(Object.keys(first).sort(), ['cardId', 'status']);
  });
});
