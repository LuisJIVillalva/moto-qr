// Edge Function (Deno): conecta el handler puro con Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { createCardHandler, RATE_LIMIT } from './handler.ts';

const url = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!url || !serviceKey) throw new Error('Faltan SUPABASE_URL o la clave de servicio');

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

Deno.serve(
  createCardHandler({
    trustedProxySecret: Deno.env.get('CARD_PROXY_SECRET'),
    fetchCard: async (cardId) => {
      const { data, error } = await supabase
        .rpc('get_public_card', { p_card_id: cardId })
        .maybeSingle<{ payload: Record<string, unknown>; updated_at: string; owner: string }>();
      if (error) throw error;
      return data ? { payload: data.payload, updatedAt: data.updated_at, owner: data.owner } : null;
    },
    downloadPhoto: async (owner) => {
      const { data, error } = await supabase.storage
        .from('card-photos')
        .download(`${owner}/photo.jpg`);
      // Sin foto subida: la ficha se muestra igual, sin foto.
      if (error || !data) return null;
      return new Uint8Array(await data.arrayBuffer());
    },
    hitRateLimit: async (key) => {
      const { data, error } = await supabase.rpc('hit_rate_limit', {
        p_key: key,
        p_limit: RATE_LIMIT.maxRequests,
        p_window_seconds: RATE_LIMIT.windowSeconds,
      });
      if (error) throw error;
      return data === true;
    },
  }),
);
