import type { SupabaseClient } from '@supabase/supabase-js';
import type { NotificationPage, NotificationRepository } from '@/data/contracts';
import type { AppNotification, NotificationCategory } from '@/domain/notifications';
import { fromPostgrestError } from './errors';

interface NotificationRow {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string | null;
  related_entity_type: string | null;
  related_entity_id: string | null;
  created_at: string;
  read_at: string | null;
}

const toNotification = (row: NotificationRow): AppNotification => ({
  id: row.id,
  category: row.category,
  title: row.title,
  message: row.message,
  relatedEntityType: row.related_entity_type,
  relatedEntityId: row.related_entity_id,
  createdAt: new Date(row.created_at),
  readAt: row.read_at ? new Date(row.read_at) : null,
});

/** RLS garante que só as notificações do próprio destinatário chegam aqui. */
export class SupabaseNotificationRepository implements NotificationRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async list({ unreadOnly, offset, limit }: { unreadOnly: boolean; offset: number; limit: number }): Promise<NotificationPage> {
    let query = this.client
      .from('notifications')
      .select('id, category, title, message, related_entity_type, related_entity_id, created_at, read_at');
    if (unreadOnly) query = query.is('read_at', null);
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + limit);
    if (error) throw fromPostgrestError(error);
    const rows = (data ?? []) as NotificationRow[];
    return { items: rows.slice(0, limit).map(toNotification), hasMore: rows.length > limit };
  }

  async unreadCount(): Promise<number> {
    const { count, error } = await this.client
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .is('read_at', null);
    if (error) throw fromPostgrestError(error);
    return count ?? 0;
  }

  async markRead(id: string): Promise<void> {
    const { error } = await this.client
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .is('read_at', null);
    if (error) throw fromPostgrestError(error);
  }

  async markAllRead(): Promise<void> {
    const { error } = await this.client
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .is('read_at', null);
    if (error) throw fromPostgrestError(error);
  }
}
