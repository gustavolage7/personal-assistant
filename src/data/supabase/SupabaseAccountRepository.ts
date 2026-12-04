import type { SupabaseClient } from '@supabase/supabase-js';
import type { AccountRepository, ProfileChanges } from '@/data/contracts';
import type { BetaNotice } from '@/domain/onboarding';
import type { Profile, ProfileStatus } from '@/domain/profile';
import { AppError } from '@/lib/errors';
import { fromAuthError, fromPostgrestError } from './errors';

const PROFILE_COLUMNS =
  'id, display_name, timezone, status, must_change_password, beta_notice_version_accepted, created_at, updated_at';

interface ProfileRow {
  id: string;
  display_name: string;
  timezone: string;
  status: ProfileStatus;
  must_change_password: boolean;
  beta_notice_version_accepted: string | null;
  created_at: string;
  updated_at: string;
}

function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    displayName: row.display_name,
    timezone: row.timezone,
    status: row.status,
    mustChangePassword: row.must_change_password,
    betaNoticeVersionAccepted: row.beta_notice_version_accepted,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export class SupabaseAccountRepository implements AccountRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  private async currentUserId(): Promise<string> {
    const { data, error } = await this.client.auth.getSession();
    if (error) throw fromAuthError(error);
    if (!data.session) throw new AppError('unauthenticated');
    return data.session.user.id;
  }

  async getOwnProfile(): Promise<Profile | null> {
    const userId = await this.currentUserId();
    const { data, error } = await this.client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle<ProfileRow>();
    if (error) throw fromPostgrestError(error);
    return data ? toProfile(data) : null;
  }

  async updateOwnProfile(changes: ProfileChanges): Promise<Profile> {
    const userId = await this.currentUserId();
    const { data, error } = await this.client
      .from('profiles')
      .update({ display_name: changes.displayName, timezone: changes.timezone })
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .single<ProfileRow>();
    if (error) throw fromPostgrestError(error);
    return toProfile(data);
  }

  async getCurrentBetaNotice(): Promise<BetaNotice | null> {
    const { data, error } = await this.client
      .from('beta_notice_versions')
      .select('version, text, published_at')
      .not('published_at', 'is', null)
      .order('published_at', { ascending: false })
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle<{ version: string; text: string; published_at: string }>();
    if (error) throw fromPostgrestError(error);
    return data ? { version: data.version, text: data.text, publishedAt: new Date(data.published_at) } : null;
  }

  async acceptBetaNotice(version: string): Promise<void> {
    const { error } = await this.client.rpc('accept_beta_notice', { p_version: version });
    if (error) throw fromPostgrestError(error);
  }

  async isPlatformAdmin(): Promise<boolean> {
    const userId = await this.currentUserId();
    // RLS: o usuário só enxerga a própria linha, se existir.
    const { data, error } = await this.client
      .from('platform_admins')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw fromPostgrestError(error);
    return data !== null;
  }
}
