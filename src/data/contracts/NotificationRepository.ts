import type { AppNotification } from '@/domain/notifications';

export interface NotificationPage {
  items: AppNotification[];
  hasMore: boolean;
}

/** Notificações internas do usuário atual (somente leitura + marcar lida). */
export interface NotificationRepository {
  list(params: { unreadOnly: boolean; offset: number; limit: number }): Promise<NotificationPage>;
  unreadCount(): Promise<number>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
}
