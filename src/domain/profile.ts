/** Espelha `public.profiles` (ver supabase/migrations). */
export type ProfileStatus = 'active' | 'blocked';

export interface Profile {
  id: string;
  displayName: string;
  /** Timezone IANA, ex.: "America/Sao_Paulo". */
  timezone: string;
  status: ProfileStatus;
  mustChangePassword: boolean;
  betaNoticeVersionAccepted: string | null;
  createdAt: Date;
  updatedAt: Date;
}
