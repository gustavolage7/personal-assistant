import { z } from 'zod';

/**
 * Configuração pública do frontend. Somente valores seguros para o navegador:
 * a URL do projeto e a chave publishable do Supabase. Chaves secretas e
 * service_role são rejeitadas aqui e também no build (vite.config.ts).
 */
export interface PublicEnv {
  supabaseUrl: string;
  supabasePublishableKey: string;
}

const JWT_PATTERN = /^[\w-]+\.([\w-]+)\.[\w-]+$/;

function isServiceRoleJwt(value: string): boolean {
  const payload = JWT_PATTERN.exec(value)?.[1];
  if (!payload) return false;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return (JSON.parse(json) as { role?: unknown }).role === 'service_role';
  } catch {
    return false;
  }
}

const envSchema = z.object({
  VITE_SUPABASE_URL: z
    .url({ protocol: /^https?$/, message: 'VITE_SUPABASE_URL deve ser uma URL http(s) válida.' })
    .transform((url) => url.replace(/\/+$/, '')),
  VITE_SUPABASE_PUBLISHABLE_KEY: z
    .string({ message: 'VITE_SUPABASE_PUBLISHABLE_KEY não foi definida.' })
    .trim()
    .min(1, 'VITE_SUPABASE_PUBLISHABLE_KEY não foi definida.')
    .refine((key) => !key.startsWith('sb_secret_'), {
      message: 'VITE_SUPABASE_PUBLISHABLE_KEY contém uma chave SECRETA. Use a chave publishable.',
    })
    .refine((key) => !isServiceRoleJwt(key), {
      message: 'VITE_SUPABASE_PUBLISHABLE_KEY contém a chave service_role. Use a chave publishable.',
    }),
});

export type EnvResult = { ok: true; env: PublicEnv } | { ok: false; issues: string[] };

export function parsePublicEnv(source: Record<string, unknown>): EnvResult {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    return { ok: false, issues: result.error.issues.map((issue) => issue.message) };
  }
  return {
    ok: true,
    env: {
      supabaseUrl: result.data.VITE_SUPABASE_URL,
      supabasePublishableKey: result.data.VITE_SUPABASE_PUBLISHABLE_KEY,
    },
  };
}

/**
 * Pré-visualização do layout sem sessão, apenas em `npm run dev`.
 * `import.meta.env.DEV` é a constante `false` no build de produção, então o
 * bundler remove este atalho do código publicado. Não concede acesso a dados:
 * sem sessão, o banco (RLS) nega qualquer leitura.
 */
export const isDevShellPreview =
  import.meta.env.DEV && import.meta.env.VITE_DEV_SHELL_PREVIEW === 'true';
