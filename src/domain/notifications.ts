export type NotificationCategory = 'agenda' | 'finance' | 'shopping' | 'health' | 'group' | 'system';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string | null;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
  createdAt: Date;
  readAt: Date | null;
}

/** Antecedências oferecidas na Agenda (minutos). */
export const REMINDER_PRESETS: readonly { minutes: number; label: string }[] = [
  { minutes: 7 * 1440, label: '7 dias antes' },
  { minutes: 4 * 1440, label: '4 dias antes' },
  { minutes: 1440, label: '1 dia antes' },
  { minutes: 60, label: '1 hora antes' },
  { minutes: 0, label: 'No horário' },
];
