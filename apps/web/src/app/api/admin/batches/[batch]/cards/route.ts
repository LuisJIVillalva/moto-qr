import {
  handleGetBatchCards,
  type AdminBatchesDeps,
  type BatchCardItem,
} from '@/lib/admin/batches-handler';
import { createServiceSupabaseClient, requireAdmin } from '@/lib/supabase/server';

interface BatchCardRow {
  card_id: string;
  status: 'unclaimed' | 'active' | 'revoked';
}

const createDeps = (): AdminBatchesDeps => ({
  checkAdmin: async () => {
    const result = await requireAdmin();
    return result.ok ? { ok: true } : { ok: false, status: result.status };
  },
  listBatches: () => Promise.resolve([]),
  createBatch: () => Promise.resolve({}),
  getBatchCards: async (batch): Promise<BatchCardItem[]> => {
    const service = createServiceSupabaseClient();
    const rpcResult = await service.rpc('get_batch_cards', { p_batch: batch });
    if (rpcResult.error) throw rpcResult.error;
    const rows = (rpcResult.data ?? []) as BatchCardRow[];
    return rows.map((row) => ({
      cardId: row.card_id,
      status: row.status,
    }));
  },
});

export async function GET(_request: Request, context: { params: Promise<{ batch: string }> }) {
  const { batch } = await context.params;
  return handleGetBatchCards(batch, createDeps());
}
