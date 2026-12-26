import {
  handleCreateBatch,
  handleListBatches,
  type AdminBatchesDeps,
  type BatchSummary,
} from '@/lib/admin/batches-handler';
import { createServiceSupabaseClient, requireAdmin } from '@/lib/supabase/server';

interface BatchRow {
  batch: string;
  created_at: string;
  total: number | string;
  unclaimed: number | string;
  active: number | string;
  revoked: number | string;
}

const createDeps = (): AdminBatchesDeps => ({
  checkAdmin: async () => {
    const result = await requireAdmin();
    return result.ok ? { ok: true } : { ok: false, status: result.status };
  },
  listBatches: async (): Promise<BatchSummary[]> => {
    const service = createServiceSupabaseClient();
    const rpcResult = await service.rpc('list_qr_batches');
    if (rpcResult.error) throw rpcResult.error;
    const rows = (rpcResult.data ?? []) as BatchRow[];
    return rows.map((row) => ({
      batch: row.batch,
      createdAt: row.created_at,
      total: Number(row.total),
      unclaimed: Number(row.unclaimed),
      active: Number(row.active),
      revoked: Number(row.revoked),
    }));
  },
  createBatch: async (batch, cardIds) => {
    const service = createServiceSupabaseClient();
    const { error } = await service.rpc('create_qr_batch', {
      p_batch: batch,
      p_card_ids: cardIds,
    });
    if (error) {
      if (error.code === '23505') return { conflict: true };
      throw error;
    }
    return {};
  },
  getBatchCards: () => Promise.resolve([]),
});

export async function GET() {
  return handleListBatches(createDeps());
}

export async function POST(request: Request) {
  return handleCreateBatch(request, createDeps());
}
