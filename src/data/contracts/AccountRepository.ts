import type { BetaNotice } from '@/domain/onboarding';
import type { Profile } from '@/domain/profile';

export interface ProfileChanges {
  displayName: string;
  timezone: string;
}

/**
 * Dados da própria conta: perfil, aviso do Beta e papel de plataforma.
 * Opera SEMPRE sobre o usuário autenticado (nunca recebe um user_id).
 */
export interface AccountRepository {
  getOwnProfile(): Promise<Profile | null>;
  /** Altera somente campos permitidos ao próprio usuário. */
  updateOwnProfile(changes: ProfileChanges): Promise<Profile>;
  /** Aviso vigente (publicado mais recente), ou null se nenhum foi publicado. */
  getCurrentBetaNotice(): Promise<BetaNotice | null>;
  /** Registra o aceite da versão vigente (validado no servidor). */
  acceptBetaNotice(version: string): Promise<void>;
  /** O usuário atual é superadministrador da plataforma? (verificado no banco) */
  isPlatformAdmin(): Promise<boolean>;
}
