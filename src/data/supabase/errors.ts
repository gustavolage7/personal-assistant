import { AuthError, type PostgrestError } from '@supabase/supabase-js';
import { AppError, toAppError, type AppErrorCode } from '@/lib/errors';

const AUTH_CODES: Record<string, AppErrorCode> = {
  // Todos os motivos de falha de login viram a MESMA mensagem genérica,
  // para não revelar se a conta existe, está bloqueada ou não confirmada.
  invalid_credentials: 'invalid_credentials',
  user_not_found: 'invalid_credentials',
  email_not_confirmed: 'invalid_credentials',
  user_banned: 'invalid_credentials',
  over_request_rate_limit: 'rate_limited',
  over_email_send_rate_limit: 'rate_limited',
  weak_password: 'weak_password',
  same_password: 'same_password',
  reauthentication_needed: 'reauthentication_required',
  session_not_found: 'unauthenticated',
  session_expired: 'unauthenticated',
  refresh_token_not_found: 'unauthenticated',
};

/** Traduz erros do Supabase Auth para os códigos do app. */
export function fromAuthError(error: unknown): AppError {
  if (error instanceof AuthError) {
    const mapped = error.code ? AUTH_CODES[error.code] : undefined;
    if (mapped) return new AppError(mapped, error.message, { cause: error });
    if (error.name === 'AuthRetryableFetchError') return new AppError('network', error.message, { cause: error });
  }
  return toAppError(error);
}

const POSTGREST_CODES: Record<string, AppErrorCode> = {
  '42501': 'forbidden', // RLS / privilégio negado
  PGRST301: 'unauthenticated', // JWT expirado/inválido
  PGRST303: 'unauthenticated',
  '22023': 'validation', // invalid_parameter_value (ex.: versão do aviso)
  '23514': 'validation', // check_violation (ex.: timezone)
  '23502': 'validation',
  '23503': 'validation', // FK inválida
  '22P02': 'validation', // formato inválido (ex.: data/uuid)
};

/** Traduz erros da API de dados (PostgREST) para os códigos do app. */
export function fromPostgrestError(error: PostgrestError): AppError {
  const mapped = POSTGREST_CODES[error.code];
  if (mapped) return new AppError(mapped, error.message, { cause: error });
  if (/failed to fetch|network/i.test(error.message)) return new AppError('network', error.message, { cause: error });
  return new AppError('unknown', error.message, { cause: error });
}
