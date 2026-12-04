import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRepositories } from '@/data/RepositoriesContext';
import { useAuth } from '@/features/auth/hooks/useAuth';

const PAGE_SIZE = 20;

export const notificationKeys = {
  all: ['notifications'] as const,
  unread: (userId: string | undefined) => ['notifications', userId, 'unread-count'] as const,
  list: (userId: string | undefined, unreadOnly: boolean) => ['notifications', userId, 'list', unreadOnly] as const,
};

/** Contador do sino: atualiza a cada minuto e ao voltar para a aba. */
export function useUnreadCount() {
  const { notifications } = useRepositories();
  const { session } = useAuth();
  return useQuery({
    queryKey: notificationKeys.unread(session?.userId),
    queryFn: () => notifications.unreadCount(),
    enabled: Boolean(session),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useNotificationList(unreadOnly: boolean) {
  const { notifications } = useRepositories();
  const { session } = useAuth();
  return useInfiniteQuery({
    queryKey: notificationKeys.list(session?.userId, unreadOnly),
    queryFn: ({ pageParam }) => notifications.list({ unreadOnly, offset: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.hasMore ? pages.length * PAGE_SIZE : undefined),
    enabled: Boolean(session),
  });
}

export function useMarkNotificationRead() {
  const { notifications } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notifications.markRead(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useMarkAllNotificationsRead() {
  const { notifications } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notifications.markAllRead(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}
