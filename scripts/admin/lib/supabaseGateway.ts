import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AdminGateway, AuditEntry, AuthUserSummary, ProfileSummary } from './gateway.ts';

const PAGE_SIZE = 200;

/** Implementação real com a Admin API do Supabase (secret key). Somente servidor/CLI. */
export class SupabaseAdminGateway implements AdminGateway {
  private readonly client: SupabaseClient;

  constructor(url: string, secretKey: string) {
    this.client = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  private async *allUsers() {
    for (let page = 1; ; page++) {
      const { data, error } = await this.client.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
      if (error) throw new Error(`Falha ao listar contas: ${error.message}`);
      yield* data.users;
      if (data.users.length < PAGE_SIZE) return;
    }
  }

  async findUserByEmail(email: string): Promise<AuthUserSummary | null> {
    for await (const user of this.allUsers()) {
      if (user.email?.toLowerCase() === email) return { id: user.id, email };
    }
    return null;
  }

  async countUsers(): Promise<number> {
    let count = 0;
    for await (const user of this.allUsers()) if (user.id) count++;
    return count;
  }

  async createUser(input: { email: string; password: string; displayName: string }): Promise<AuthUserSummary> {
    const { data, error } = await this.client.auth.admin.createUser({
      email: input.email,
      password: input.password,
      // Conta já confirmada: o Beta não envia e-mails.
      email_confirm: true,
      user_metadata: { display_name: input.displayName },
    });
    if (error || !data.user) throw new Error(`Falha ao criar a conta: ${error?.message ?? 'sem retorno'}`);
    return { id: data.user.id, email: input.email };
  }

  async deleteUser(userId: string): Promise<void> {
    const { error } = await this.client.auth.admin.deleteUser(userId);
    if (error) throw new Error(`Falha ao remover a conta: ${error.message}`);
  }

  async getProfile(userId: string): Promise<ProfileSummary | null> {
    const { data, error } = await this.client
      .from('profiles')
      .select('id, must_change_password')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw new Error(`Falha ao ler o perfil: ${error.message}`);
    return data ? { id: data.id as string, mustChangePassword: data.must_change_password as boolean } : null;
  }

  async createProfile(input: { userId: string; displayName: string }): Promise<void> {
    const { error } = await this.client.from('profiles').insert({
      id: input.userId,
      display_name: input.displayName,
      must_change_password: true,
    });
    if (error) throw new Error(`Falha ao criar o perfil: ${error.message}`);
  }

  async listPlatformAdminIds(): Promise<string[]> {
    const { data, error } = await this.client.from('platform_admins').select('user_id');
    if (error) throw new Error(`Falha ao ler superadministradores: ${error.message}`);
    return (data ?? []).map((row) => row.user_id as string);
  }

  async addPlatformAdmin(userId: string, note: string): Promise<void> {
    const { error } = await this.client.from('platform_admins').insert({ user_id: userId, note });
    if (error) throw new Error(`Falha ao registrar superadministrador: ${error.message}`);
  }

  async writeAudit(entry: AuditEntry): Promise<void> {
    const { error } = await this.client.from('admin_audit_log').insert({
      actor_user_id: null, // operador via CLI (fora do app)
      target_user_id: entry.targetUserId,
      action: entry.action,
      result: entry.result,
      metadata: entry.metadata,
    });
    if (error) throw new Error(error.message);
  }
}
