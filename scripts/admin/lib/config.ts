import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Raiz do projeto (scripts/admin/lib → ../../..). */
export const PROJECT_ROOT = resolve(import.meta.dirname, '..', '..', '..');

export interface OperatorConfig {
  supabaseUrl: string;
  projectRef: string;
  publishableKey: string;
}

/**
 * Carrega URL e chave publishable de .env.local / .env (o primeiro tem
 * prioridade, como no Vite). Não lê nem exibe outros valores.
 */
export function loadOperatorConfig(root = PROJECT_ROOT): OperatorConfig {
  for (const file of ['.env.local', '.env']) {
    const path = resolve(root, file);
    if (existsSync(path)) process.loadEnvFile(path); // não sobrescreve variáveis já definidas
  }

  const url = process.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) {
    throw new Error('VITE_SUPABASE_URL ausente ou inválida em .env/.env.local.');
  }
  if (!publishableKey) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY ausente em .env/.env.local.');
  }
  const projectRef = new URL(url).hostname.split('.')[0]!;
  return { supabaseUrl: url, projectRef, publishableKey };
}

export type SecretKeyKind = 'secret' | 'service_role_jwt';

/** Classifica a chave SEM nunca exibi-la. */
export function classifySecretKey(value: string): SecretKeyKind | null {
  if (value.startsWith('sb_secret_')) return 'secret';
  const payload = value.split('.')[1];
  if (value.split('.').length === 3 && payload) {
    try {
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { role?: unknown };
      if (claims.role === 'service_role') return 'service_role_jwt';
    } catch {
      return null;
    }
  }
  return null;
}

const SECRET_TOKEN = /sb_secret_[A-Za-z0-9_-]+/g;
const JWT_TOKEN = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;

/**
 * Aceita o arquivo só com a chave ou com rótulo (ex.: `SECRET_KEY=sb_secret_...`
 * ou `secret: sb_secret_...`). Recusa arquivos com mais de uma chave diferente.
 */
export function extractSecretKey(content: string): string | null {
  const found = new Set([...(content.match(SECRET_TOKEN) ?? []), ...(content.match(JWT_TOKEN) ?? [])]);
  if (found.size !== 1) return null;
  return [...found][0]!;
}

/**
 * Lê a secret key de secret.txt (raiz do projeto, fora do Git).
 * Usada SOMENTE por scripts de operação; nunca pelo frontend.
 */
export function loadSecretKey(root = PROJECT_ROOT): string {
  const path = resolve(root, 'secret.txt');
  if (!existsSync(path)) {
    throw new Error(
      'Arquivo secret.txt não encontrado na raiz do projeto. Crie-o com a secret key ' +
        '(Dashboard › Project Settings › API Keys) — ele é ignorado pelo Git.',
    );
  }
  const value = extractSecretKey(readFileSync(path, 'utf8'));
  if (!value || !classifySecretKey(value)) {
    throw new Error(
      'O conteúdo de secret.txt não parece ser uma secret key do Supabase (esperado "sb_secret_..."). ' +
        'Verifique se não foi colada a chave publishable.',
    );
  }
  return value;
}
