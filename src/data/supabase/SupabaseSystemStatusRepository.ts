import type { SystemStatus, SystemStatusRepository } from '@/data/contracts';
import type { PublicEnv } from '@/lib/env';
import { AppError, toAppError } from '@/lib/errors';

const TIMEOUT_MS = 8000;

/**
 * Verifica a conectividade consultando o endpoint público de saúde do
 * Supabase Auth. Não lê dados de usuários e não exige sessão.
 */
export class SupabaseSystemStatusRepository implements SystemStatusRepository {
  private readonly env: PublicEnv;
  private readonly fetchImpl: typeof fetch;

  constructor(env: PublicEnv, fetchImpl: typeof fetch = (...args) => fetch(...args)) {
    this.env = env;
    this.fetchImpl = fetchImpl;
  }

  async check(): Promise<SystemStatus> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.env.supabaseUrl}/auth/v1/health`, {
        headers: { apikey: this.env.supabasePublishableKey },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw toAppError(error);
    }

    if (response.status === 401 || response.status === 403) {
      // Chave publishable inválida ou revogada: problema de configuração.
      throw new AppError('config', `Supabase recusou a chave publishable (HTTP ${response.status}).`);
    }
    if (!response.ok) {
      throw new AppError('service_unavailable', `Supabase respondeu HTTP ${response.status}.`);
    }

    return { online: true, checkedAt: new Date() };
  }
}
