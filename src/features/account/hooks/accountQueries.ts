import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProfileChanges } from '@/data/contracts';
import { useRepositories } from '@/data/RepositoriesContext';
import { resolveAccessState, type AccessState } from '@/domain/onboarding';
import { useAuth } from '@/features/auth/hooks/useAuth';

/** Chaves de cache por usuário (o cache também é limpo ao trocar de conta). */
export const accountKeys = {
  all: ['account'] as const,
  profile: (userId: string | undefined) => ['account', userId, 'profile'] as const,
  betaNotice: ['account', 'beta-notice'] as const,
  platformAdmin: (userId: string | undefined) => ['account', userId, 'platform-admin'] as const,
};

export function useOwnProfile() {
  const { account } = useRepositories();
  const { session } = useAuth();
  return useQuery({
    queryKey: accountKeys.profile(session?.userId),
    queryFn: () => account.getOwnProfile(),
    enabled: Boolean(session),
  });
}

export function useCurrentBetaNotice() {
  const { account } = useRepositories();
  const { session } = useAuth();
  return useQuery({
    queryKey: accountKeys.betaNotice,
    queryFn: () => account.getCurrentBetaNotice(),
    enabled: Boolean(session),
    staleTime: 5 * 60_000,
  });
}

export function useIsPlatformAdmin() {
  const { account } = useRepositories();
  const { session } = useAuth();
  return useQuery({
    queryKey: accountKeys.platformAdmin(session?.userId),
    queryFn: () => account.isPlatformAdmin(),
    enabled: Boolean(session),
  });
}

export type AccessStateQuery =
  | { status: 'pending' }
  | { status: 'error'; error: unknown; retry: () => void }
  | { status: 'success'; state: AccessState };

/** Estado de acesso da conta logada (perfil + aviso vigente). */
export function useAccessState(): AccessStateQuery {
  const profile = useOwnProfile();
  const notice = useCurrentBetaNotice();

  if (profile.isError || notice.isError) {
    return {
      status: 'error',
      error: profile.error ?? notice.error,
      retry: () => {
        void profile.refetch();
        void notice.refetch();
      },
    };
  }
  if (profile.isPending || notice.isPending) return { status: 'pending' };
  return { status: 'success', state: resolveAccessState(profile.data, notice.data) };
}

export function useAcceptBetaNotice() {
  const { account } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (version: string) => account.acceptBetaNotice(version),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.all }),
  });
}

export function useUpdateProfile() {
  const { account } = useRepositories();
  const { session } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: ProfileChanges) => account.updateOwnProfile(changes),
    onSuccess: (profile) => queryClient.setQueryData(accountKeys.profile(session?.userId), profile),
  });
}

/**
 * Troca de senha. Com `currentPassword`, reautentica antes (Configurações).
 * No primeiro acesso a sessão acabou de ser criada com a senha provisória.
 */
export function useChangePassword() {
  const { auth } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { newPassword: string; currentPassword?: string }) => {
      if (input.currentPassword !== undefined) await auth.verifyCurrentPassword(input.currentPassword);
      await auth.updatePassword(input.newPassword);
    },
    // O servidor libera must_change_password; recarrega o perfil.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.all }),
  });
}
