import type { AgendaRepository } from '@/data/contracts';
import type { AgendaEvent } from '@/domain/agenda';
import { AppError } from '@/lib/errors';

let seq = 0;
const nextId = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

/** Agenda em memória que imita as regras do servidor (dono, edição, exclusão). */
export function createFakeAgenda(userId: string, initial: AgendaEvent[] = []) {
  const events = new Map(initial.map((e) => [e.id, structuredClone(e)]));
  const view = (e: AgendaEvent): AgendaEvent => structuredClone(e);

  const repo: AgendaRepository & { events: Map<string, AgendaEvent> } = {
    events,
    list({ period, now, search, offset, limit, range }) {
      let items = [...events.values()];
      if (range) items = items.filter((e) => e.startsAt >= range.from && e.startsAt < range.to);
      else if (period === 'upcoming') items = items.filter((e) => e.startsAt >= now);
      if (period === 'past') items = items.filter((e) => e.startsAt < now);
      if (search) items = items.filter((e) => e.title.toLowerCase().includes(search.toLowerCase()));
      items.sort((a, b) => (period === 'past' ? -1 : 1) * (a.startsAt.getTime() - b.startsAt.getTime()));
      return Promise.resolve({ items: items.slice(offset, offset + limit).map(view), hasMore: items.length > offset + limit });
    },
    get: (id) => Promise.resolve(events.has(id) ? view(events.get(id)!) : null),
    save(id, input) {
      const existing = id ? events.get(id) : undefined;
      if (id && (!existing || !existing.canEdit)) return Promise.reject(new AppError('forbidden'));
      const eventId = id ?? nextId();
      const previous = existing?.requirements ?? [];
      events.set(eventId, {
        id: eventId,
        ownerUserId: existing?.ownerUserId ?? userId,
        ...input,
        requirements: input.requirements.map((r) => ({
          ...r,
          id: r.id ?? nextId(),
          fulfilledAt: previous.find((p) => p.id === r.id)?.fulfilledAt ?? null,
        })),
        lifecycle: existing?.lifecycle ?? 'planned',
        visibility: existing?.visibility ?? 'private',
        isOwner: existing?.isOwner ?? true,
        canEdit: true,
        myReminders: existing?.myReminders ?? [],
        updatedAt: new Date(),
      });
      return Promise.resolve(eventId);
    },
    setLifecycle(id, lifecycle) {
      const e = events.get(id);
      if (!e?.canEdit) return Promise.reject(new AppError('forbidden'));
      e.lifecycle = lifecycle;
      return Promise.resolve();
    },
    setRequirementFulfilled(requirementId, fulfilled) {
      for (const e of events.values()) {
        const r = e.requirements.find((x) => x.id === requirementId);
        if (r) {
          if (!e.canEdit) return Promise.reject(new AppError('forbidden'));
          r.fulfilledAt = fulfilled ? new Date() : null;
          return Promise.resolve();
        }
      }
      return Promise.reject(new AppError('not_found'));
    },
    setReminder(eventId, minutes, enabled) {
      const e = events.get(eventId);
      if (!e) return Promise.reject(new AppError('forbidden'));
      e.myReminders = enabled ? [...new Set([...e.myReminders, minutes])] : e.myReminders.filter((m) => m !== minutes);
      return Promise.resolve();
    },
    remove(id) {
      const e = events.get(id);
      if (!e?.isOwner) return Promise.reject(new AppError('forbidden'));
      events.delete(id);
      return Promise.resolve();
    },
  };
  return repo;
}

export function makeEvent(overrides: Partial<AgendaEvent> = {}): AgendaEvent {
  return {
    id: nextId(),
    ownerUserId: '00000000-0000-4000-8000-00000000000a',
    title: 'Evento fictício',
    description: null,
    location: null,
    startsAt: new Date(Date.now() + 2 * 86_400_000),
    endsAt: null,
    allDay: false,
    timezone: 'America/Sao_Paulo',
    reason: null,
    lifecycle: 'planned',
    kind: 'simple',
    visibility: 'private',
    requirements: [],
    isOwner: true,
    canEdit: true,
    myReminders: [],
    updatedAt: new Date(),
    ...overrides,
  };
}
