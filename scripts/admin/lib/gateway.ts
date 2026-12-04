/**
 * Operações administrativas necessárias ao provisionamento. A implementação
 * real usa a Admin API do Supabase com a secret key (supabaseGateway.ts);
 * os testes usam uma implementação em memória.
 */
export interface AuthUserSummary {
  id: string;
  email: string;
}

export interface ProfileSummary {
  id: string;
  mustChangePassword: boolean;
}

export interface AuditEntry {
  action: string;
  result: 'success' | 'failure' | 'denied';
  targetUserId: string | null;
  /** Nunca incluir senhas, tokens, e-mails ou dados de módulos. */
  metadata: Record<string, string | number | boolean>;
}

export interface AdminGateway {
  findUserByEmail(email: string): Promise<AuthUserSummary | null>;
  countUsers(): Promise<number>;
  createUser(input: { email: string; password: string; displayName: string }): Promise<AuthUserSummary>;
  deleteUser(userId: string): Promise<void>;
  getProfile(userId: string): Promise<ProfileSummary | null>;
  createProfile(input: { userId: string; displayName: string }): Promise<void>;
  listPlatformAdminIds(): Promise<string[]>;
  addPlatformAdmin(userId: string, note: string): Promise<void>;
  writeAudit(entry: AuditEntry): Promise<void>;
}
