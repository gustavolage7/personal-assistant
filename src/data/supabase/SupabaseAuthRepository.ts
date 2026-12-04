import type { Session, SupabaseClient } from '@supabase/supabase-js';
import type { AuthRepository } from '@/data/contracts';
import type { AuthSession } from '@/domain/auth';
import { toAppError } from '@/lib/errors';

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
    if (error) throw toAppError(error);
    return toAuthSession(data.session);
  }

  onSessionChange(listener: (session: AuthSession | null) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => {
      listener(toAuthSession(session));
    });
    return () => data.subscription.unsubscribe();
  }

  async signOut(): Promise<void> {
    // scope 'local': encerra a sessão deste dispositivo.
    const { error } = await this.client.auth.signOut({ scope: 'local' });
    if (error) throw toAppError(error);
  }
}
