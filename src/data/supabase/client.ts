import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { PublicEnv } from '@/lib/env';

/**
 * Cliente Supabase do navegador. Usa SOMENTE a chave publishable; toda
 * autorização é feita pelo banco (RLS). Operações privilegiadas ficarão em
 * Edge Functions (supabase/functions), nunca no frontend.
 */
export function createSupabaseBrowserClient(env: PublicEnv): SupabaseClient {
  return createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // Beta sem magic link, OAuth ou recuperação por e-mail: não há tokens
      // na URL a processar. Desligar evita aceitar sessões injetadas via link.
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });
}
