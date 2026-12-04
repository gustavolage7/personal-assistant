import type { NotificationRepository } from '@/data/contracts';
import type { AppNotification } from '@/domain/notifications';

/** Notificações em memória (somente do usuário atual, como a RLS garante). */
export function createFakeNotifications(initial: AppNotification[] = []) {
  const items = initial.map((n) => ({ ...n }));
  const repo: NotificationRepository & { items: AppNotification[] } = {
    items,
    list({ unreadOnly, offset, limit }) {
      const filtered = items
        .filter((n) => !unreadOnly || !n.readAt)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      return Promise.resolve({ items: filtered.slice(offset, offset + limit), hasMore: filtered.length > offset + limit });
    },
    unreadCount: () => Promise.resolve(items.filter((n) => !n.readAt).length),
    markRead(id) {
      const n = items.find((x) => x.id === id);
      if (n && !n.readAt) n.readAt = new Date();
      return Promise.resolve();
    },
    markAllRead() {
      items.forEach((n) => (n.readAt ??= new Date()));
      return Promise.resolve();
    },
  };
  return repo;
}

let seq = 0;
export function makeNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  seq += 1;
  return {
    id: `n-${seq}`,
    category: 'agenda',
    title: 'Lembrete: Evento fictício',
    message: 'Atividade em 1 dia(s).',
    relatedEntityType: 'agenda_event',
    relatedEntityId: null,
    createdAt: new Date(Date.now() - seq * 60_000),
    readAt: null,
    ...overrides,
  };
}
