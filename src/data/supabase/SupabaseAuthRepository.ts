import type { Session, SupabaseClient } from '@supabase/supabase-js';
import type { AuthRepository } from '@/data/contracts';
import type { AuthSession } from '@/domain/auth';
import { AppError } from '@/lib/errors';
import { fromAuthError } from './errors';

function toAuthSession(session: Session | null): AuthSession | null {
  if (!session) return null;
  return {
    userId: session.user.id,
    email: session.user.email ?? null,
    expiresAt: session.expires_at ? new Date(session.expires_at * 1000) : null,
  };
}

export class SupabaseAuthRepository implements AuthRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async getSession(): Promise<AuthSession | null> {
    const { data, error } = await this.client.auth.getSession();
    if (error) throw fromAuthError(error);
    return toAuthSession(data.session);
  }

  onSessionChange(listener: (session: AuthSession | null) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => {
      listener(toAuthSession(session));
    });
    return () => data.subscription.unsubscribe();
  }

  async signInWithPassword(email: string, password: string): Promise<AuthSession> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw fromAuthError(error);
    const session = toAuthSession(data.session);
    if (!session) throw new AppError('invalid_credentials');
    return session;
  }

  async verifyCurrentPassword(password: string): Promise<void> {
    const { data } = await this.client.auth.getSession();
    const email = data.session?.user.email;
    if (!email) throw new AppError('unauthenticated');
    // Reautenticação: um novo login com a senha atual confirma a identidade.
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw fromAuthError(error);
  }

  async updatePassword(newPassword: string): Promise<void> {
    const { error } = await this.client.auth.updateUser({ password: newPassword });
    if (error) throw fromAuthError(error);
  }

  async signOut(): Promise<void> {
    // scope 'local': encerra a sessão deste dispositivo.
    const { error } = await this.client.auth.signOut({ scope: 'local' });
    if (error) throw fromAuthError(error);
  }
}
