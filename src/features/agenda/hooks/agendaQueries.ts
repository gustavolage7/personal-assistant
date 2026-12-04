import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { AgendaPeriod } from '@/data/contracts';
import { useRepositories } from '@/data/RepositoriesContext';
import type { AgendaEventInput, AgendaLifecycle } from '@/domain/agenda';
import { useOwnProfile } from '@/features/account/hooks/accountQueries';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { startOfTodayUtc } from '@/lib/datetime';

export const AGENDA_PAGE_SIZE = 30;
const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

export const agendaKeys = {
  all: ['agenda'] as const,
  list: (userId: string | undefined, filters: object) => ['agenda', userId, 'list', filters] as const,
  event: (userId: string | undefined, id: string) => ['agenda', userId, 'event', id] as const,
};

/** Fuso do perfil (Configurações), usado para exibir e para novos eventos. */
export function useUserTimezone(): string {
  return useOwnProfile().data?.timezone ?? DEFAULT_TIMEZONE;
}

export function useAgendaList(filters: { period: AgendaPeriod; search: string }) {
  const { agenda } = useRepositories();
  const { session } = useAuth();
  const timezone = useUserTimezone();
  const now = useMemo(() => startOfTodayUtc(timezone), [timezone]);

  return useInfiniteQuery({
    queryKey: agendaKeys.list(session?.userId, { ...filters, now: now.toISOString() }),
    queryFn: ({ pageParam }) =>
      agenda.list({ ...filters, now, offset: pageParam, limit: AGENDA_PAGE_SIZE }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.hasMore ? pages.length * AGENDA_PAGE_SIZE : undefined),
    // Mantém a lista na tela enquanto filtros/busca carregam (sem "piscar").
    placeholderData: keepPreviousData,
    enabled: Boolean(session),
  });
}

export function useAgendaEvent(id: string) {
  const { agenda } = useRepositories();
  const { session } = useAuth();
  return useQuery({
    queryKey: agendaKeys.event(session?.userId, id),
    queryFn: () => agenda.get(id),
    enabled: Boolean(session),
  });
}

function useInvalidateAgenda() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: agendaKeys.all });
}

export function useSaveAgendaEvent() {
  const { agenda } = useRepositories();
  const invalidate = useInvalidateAgenda();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: AgendaEventInput }) => agenda.save(id, input),
    onSuccess: invalidate,
  });
}

export function useSetAgendaLifecycle() {
  const { agenda } = useRepositories();
  const invalidate = useInvalidateAgenda();
  return useMutation({
    mutationFn: ({ id, lifecycle }: { id: string; lifecycle: AgendaLifecycle }) => agenda.setLifecycle(id, lifecycle),
    onSuccess: invalidate,
  });
}

export function useToggleRequirement() {
  const { agenda } = useRepositories();
  const invalidate = useInvalidateAgenda();
  return useMutation({
    mutationFn: ({ id, fulfilled }: { id: string; fulfilled: boolean }) =>
      agenda.setRequirementFulfilled(id, fulfilled),
    onSettled: invalidate,
  });
}

export function useDeleteAgendaEvent() {
  const { agenda } = useRepositories();
  const invalidate = useInvalidateAgenda();
  return useMutation({
    mutationFn: (id: string) => agenda.remove(id),
    onSuccess: invalidate,
  });
}

export function useSetReminder() {
  const { agenda } = useRepositories();
  const invalidate = useInvalidateAgenda();
  return useMutation({
    mutationFn: ({ eventId, minutes, enabled }: { eventId: string; minutes: number; enabled: boolean }) =>
      agenda.setReminder(eventId, minutes, enabled),
    onSettled: invalidate,
  });
}

/** Eventos de um intervalo (visão de calendário). */
export function useAgendaRange(range: { from: Date; to: Date }) {
  const { agenda } = useRepositories();
  const { session } = useAuth();
  return useQuery({
    queryKey: agendaKeys.list(session?.userId, { from: range.from.toISOString(), to: range.to.toISOString() }),
    queryFn: () => agenda.list({ period: 'all', now: range.from, range, offset: 0, limit: 500 }),
    placeholderData: keepPreviousData,
    enabled: Boolean(session),
  });
}
