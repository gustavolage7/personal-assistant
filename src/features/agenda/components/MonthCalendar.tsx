import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { agendaEventPath } from '@/app/paths';
import { Button, ErrorState, LoadingState } from '@/components/ui';
import { agendaStatus, type AgendaEvent } from '@/domain/agenda';
import { formatTime, utcToZoned, zonedToUtc } from '@/lib/datetime';
import { getUserMessage } from '@/lib/errors';
import { useAgendaRange } from '../hooks/agendaQueries';
import styles from '../Agenda.module.css';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MAX_PER_DAY = 3;
const pad = (n: number) => String(n).padStart(2, '0');

/** Visão mensal (doc 04: calendário além da lista). */
export function MonthCalendar({ timezone }: { timezone: string }) {
  const today = utcToZoned(new Date(), timezone).date;
  const [month, setMonth] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) }));

  const range = useMemo(() => {
    const next = month.m === 12 ? { y: month.y + 1, m: 1 } : { y: month.y, m: month.m + 1 };
    return {
      from: zonedToUtc(`${month.y}-${pad(month.m)}-01`, '00:00', timezone),
      to: zonedToUtc(`${next.y}-${pad(next.m)}-01`, '00:00', timezone),
    };
  }, [month, timezone]);
  const query = useAgendaRange(range);

  const byDay = useMemo(() => {
    const map = new Map<string, AgendaEvent[]>();
    for (const event of query.data?.items ?? []) {
      const day = utcToZoned(event.startsAt, timezone).date;
      map.set(day, [...(map.get(day) ?? []), event]);
    }
    return map;
  }, [query.data, timezone]);

  const daysInMonth = new Date(Date.UTC(month.y, month.m, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(month.y, month.m - 1, 1)).getUTCDay();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${month.y}-${pad(month.m)}-${pad(i + 1)}`),
  ];
  const title = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(month.y, month.m - 1, 15)),
  );
  const shift = (delta: number) =>
    setMonth(({ y, m }) => {
      const index = y * 12 + (m - 1) + delta;
      return { y: Math.floor(index / 12), m: (index % 12) + 1 };
    });

  return (
    <section aria-labelledby="calendar-title" className={styles.calendar}>
      <div className={styles.calendarHeader}>
        <Button variant="ghost" size="sm" onClick={() => shift(-1)} aria-label="Mês anterior">
          ‹
        </Button>
        <h2 id="calendar-title" className={styles.calendarTitle}>
          {title}
        </h2>
        <Button variant="ghost" size="sm" onClick={() => shift(1)} aria-label="Próximo mês">
          ›
        </Button>
      </div>
      {query.isPending && <LoadingState />}
      {query.isError && <ErrorState message={getUserMessage(query.error)} onRetry={() => void query.refetch()} />}
      {query.isSuccess && (
        <div className={styles.grid} role="grid" aria-labelledby="calendar-title">
          {WEEKDAYS.map((d) => (
            <div key={d} role="columnheader" className={styles.weekday}>
              {d}
            </div>
          ))}
          {cells.map((day, index) => {
            if (!day) return <div key={`vazio-${index}`} className={styles.cellEmpty} aria-hidden="true" />;
            const events = byDay.get(day) ?? [];
            return (
              <div
                key={day}
                role="gridcell"
                className={day === today ? `${styles.cell} ${styles.today}` : styles.cell}
                aria-label={`Dia ${Number(day.slice(8))}: ${events.length} compromisso(s)`}
              >
                <span className={styles.dayNumber}>{Number(day.slice(8))}</span>
                <ul className={styles.cellEvents}>
                  {events.slice(0, MAX_PER_DAY).map((event) => {
                    const status = agendaStatus(event);
                    return (
                      <li key={event.id}>
                        <Link
                          to={agendaEventPath(event.id)}
                          className={status === 'cancelled' ? `${styles.chip} ${styles.chipCancelled}` : styles.chip}
                        >
                          {!event.allDay && <span className={styles.chipTime}>{formatTime(event.startsAt, timezone)}</span>}{' '}
                          {event.title}
                        </Link>
                      </li>
                    );
                  })}
                  {events.length > MAX_PER_DAY && (
                    <li className={styles.more}>+{events.length - MAX_PER_DAY}</li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
