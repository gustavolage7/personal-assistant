import { randomUUID } from 'node:crypto';
import type { AdminGateway, AuditEntry, AuthUserSummary, ProfileSummary } from '../../scripts/admin/lib/gateway.ts';

/** Supabase em memória para testar as regras de provisionamento. */
export class FakeGateway implements AdminGateway {
  users = new Map<string, { id: string; email: string; password: string }>();
  profiles = new Map<string, ProfileSummary & { displayName: string }>();
  admins = new Set<string>();
  audit: AuditEntry[] = [];
  failOn: Partial<Record<'createProfile' | 'addPlatformAdmin' | 'deleteUser' | 'writeAudit', boolean>> = {};

  seedUser(email: string, password = 'senha-antiga'): string {
    const id = randomUUID();
    this.users.set(id, { id, email, password });
    return id;
  }

  async findUserByEmail(email: string): Promise<AuthUserSummary | null> {
    const user = [...this.users.values()].find((u) => u.email === email);
    return user ? { id: user.id, email: user.email } : null;
  }

  async countUsers(): Promise<number> {
    return this.users.size;
  }

  async createUser(input: { email: string; password: string }): Promise<AuthUserSummary> {
    if (await this.findUserByEmail(input.email)) throw new Error('duplicado');
    const id = randomUUID();
    this.users.set(id, { id, email: input.email, password: input.password });
    return { id, email: input.email };
  }

  async deleteUser(userId: string): Promise<void> {
    if (this.failOn.deleteUser) throw new Error('falha simulada em deleteUser');
    this.users.delete(userId);
    this.profiles.delete(userId);
  }

  async getProfile(userId: string): Promise<ProfileSummary | null> {
    return this.profiles.get(userId) ?? null;
  }

  async createProfile(input: { userId: string; displayName: string }): Promise<void> {
    if (this.failOn.createProfile) throw new Error('falha simulada em createProfile');
    if (this.profiles.has(input.userId)) throw new Error('perfil duplicado');
    this.profiles.set(input.userId, { id: input.userId, mustChangePassword: true, displayName: input.displayName });
  }

  async listPlatformAdminIds(): Promise<string[]> {
    return [...this.admins];
  }

  async addPlatformAdmin(userId: string): Promise<void> {
    if (this.failOn.addPlatformAdmin) throw new Error('falha simulada em addPlatformAdmin');
    if (this.admins.has(userId)) throw new Error('admin duplicado');
    this.admins.add(userId);
  }

  async writeAudit(entry: AuditEntry): Promise<void> {
    if (this.failOn.writeAudit) throw new Error('falha simulada em writeAudit');
    this.audit.push(entry);
  }
}
