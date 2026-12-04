import { useState } from 'react';
import { useNavigate } from 'react-router';
import { agendaEventPath } from '@/app/paths';
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui';
import type { AppNotification } from '@/domain/notifications';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { getUserMessage } from '@/lib/errors';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationList,
  useUnreadCount,
} from '../hooks/notificationQueries';
import styles from './NotificationsPage.module.css';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function originPath(n: AppNotification): string | null {
  if (n.relatedEntityType === 'agenda_event' && n.relatedEntityId) return agendaEventPath(n.relatedEntityId);
  return null;
}

/** Central de notificações internas (sem e-mail/push; aparecem ao entrar). */
export function NotificationsPage() {
  useDocumentTitle('Notificações');
  const [unreadOnly, setUnreadOnly] = useState(true);
  const list = useNotificationList(unreadOnly);
  const { data: unread = 0 } = useUnreadCount();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const navigate = useNavigate();
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  function open(n: AppNotification) {
    const path = originPath(n);
    if (!n.readAt) markRead.mutate(n.id);
    // A página de origem revalida o acesso (registro excluído/sem permissão → mensagem neutra).
    if (path) void navigate(path);
  }

  return (
    <>
      <PageHeader
        title="Notificações"
        description="Avisos gerados dentro do aplicativo. Nada é enviado por e-mail ou celular."
      />
      <div className={styles.toolbar}>
        <div className={styles.tabs} role="tablist" aria-label="Filtro">
          {[
            { value: true, label: `Não lidas${unread ? ` (${unread})` : ''}` },
            { value: false, label: 'Todas' },
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={unreadOnly === tab.value}
              className={unreadOnly === tab.value ? styles.tabActive : styles.tab}
              onClick={() => setUnreadOnly(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {unread > 0 && (
          <Button variant="secondary" size="sm" loading={markAll.isPending} onClick={() => markAll.mutate()}>
            Marcar todas como lidas
          </Button>
        )}
      </div>

      {list.isPending && <LoadingState />}
      {list.isError && <ErrorState message={getUserMessage(list.error)} onRetry={() => void list.refetch()} />}
      {list.isSuccess && items.length === 0 && (
        <EmptyState
          title={unreadOnly ? 'Nenhuma notificação não lida' : 'Nenhuma notificação ainda'}
          description="Ative lembretes nos seus compromissos da Agenda para recebê-los aqui."
        />
      )}

      <ul className={styles.list}>
        {items.map((n) => (
          <li key={n.id}>
            <Card as="article" className={n.readAt ? styles.item : `${styles.item} ${styles.unread}`}>
              <div className={styles.itemMain}>
                <h2 className={styles.title}>
                  {!n.readAt && <span className="sr-only">Não lida: </span>}
                  {n.title}
                </h2>
                {n.message && <p>{n.message}</p>}
                <p className={styles.meta}>{dateFormatter.format(n.createdAt)}</p>
              </div>
              <div className={styles.itemActions}>
                {originPath(n) && (
                  <Button size="sm" onClick={() => open(n)}>
                    Abrir
                  </Button>
                )}
                {!n.readAt && (
                  <Button variant="ghost" size="sm" onClick={() => markRead.mutate(n.id)}>
                    Marcar como lida
                  </Button>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>

      {list.hasNextPage && (
        <Button variant="secondary" loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          Carregar mais
        </Button>
      )}
    </>
  );
}
