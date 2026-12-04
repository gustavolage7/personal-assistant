import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { agendaEventPath, paths } from "@/app/paths";
import {
  Button,
  buttonClassName,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SelectField,
  TextField,
} from "@/components/ui";
import type { AgendaPeriod } from "@/data/contracts";
import {
  agendaStatus,
  AGENDA_STATUS_LABEL,
  type AgendaEvent,
  type AgendaStatus,
} from "@/domain/agenda";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { formatDayHeading, formatTime, utcToZoned } from "@/lib/datetime";
import { getUserMessage } from "@/lib/errors";
import { AgendaStatusBadge } from "../components/AgendaStatusBadge";
import { MonthCalendar } from "../components/MonthCalendar";
import { useAgendaList, useUserTimezone } from "../hooks/agendaQueries";
import styles from "../Agenda.module.css";

const PERIODS = [
  { value: "upcoming", label: "Próximos" },
  { value: "past", label: "Passados" },
  { value: "all", label: "Todos" },
] as const;

const STATUS_OPTIONS = [
  { value: "", label: "Todos os estados" },
  ...(Object.keys(AGENDA_STATUS_LABEL) as AgendaStatus[]).map((s) => ({
    value: s,
    label: AGENDA_STATUS_LABEL[s],
  })),
];

function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function AgendaPage() {
  useDocumentTitle("Agenda");
  const timezone = useUserTimezone();
  const [view, setView] = useState<"list" | "calendar">("list");
  const [period, setPeriod] = useState<AgendaPeriod>("upcoming");
  const [status, setStatus] = useState<AgendaStatus | "">("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search);
  const list = useAgendaList({ period, search: debouncedSearch });

  const events = useMemo(() => {
    const all = list.data?.pages.flatMap((p) => p.items) ?? [];
    return status ? all.filter((e) => agendaStatus(e) === status) : all;
  }, [list.data, status]);

  const groups = useMemo(() => {
    const byDay = new Map<string, AgendaEvent[]>();
    for (const event of events) {
      const day = utcToZoned(event.startsAt, timezone).date;
      byDay.set(day, [...(byDay.get(day) ?? []), event]);
    }
    return [...byDay.entries()];
  }, [events, timezone]);

  return (
    <>
      <div className={styles.headerRow}>
        <PageHeader
          title="Agenda"
          description="Compromissos e requisitos de preparação."
        />
        <Link to={paths.agendaNew} className={buttonClassName()}>
          Novo compromisso
        </Link>
      </div>

      <div
        className={`${styles.modeSwitch} ${styles.viewSwitch}`}
        role="radiogroup"
        aria-label="Visualização"
      >
        {(["list", "calendar"] as const).map((v) => (
          <label
            key={v}
            className={view === v ? styles.modeActive : styles.mode}
          >
            <input
              type="radio"
              name="view"
              className="sr-only"
              checked={view === v}
              onChange={() => setView(v)}
            />
            {v === "list" ? "Lista" : "Calendário"}
          </label>
        ))}
      </div>

      {view === "calendar" && <MonthCalendar timezone={timezone} />}

      {view === "list" && (
        <>
          <div className={styles.filters} role="search">
            <SelectField
              label="Período"
              options={PERIODS}
              value={period}
              onChange={(e) => setPeriod(e.target.value as AgendaPeriod)}
            />
            <SelectField
              label="Estado"
              options={STATUS_OPTIONS}
              value={status}
              onChange={(e) => setStatus(e.target.value as AgendaStatus | "")}
            />
            <TextField
              label="Buscar pelo título"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {list.isPending && <LoadingState />}
          {list.isError && (
            <ErrorState
              message={getUserMessage(list.error)}
              onRetry={() => void list.refetch()}
            />
          )}
          {list.isSuccess && events.length === 0 && (
            <EmptyState
              title="Nenhum compromisso encontrado"
              description={
                search || status || period !== "upcoming"
                  ? "Ajuste os filtros para ver outros compromissos."
                  : "Crie seu primeiro compromisso para começar."
              }
            />
          )}

          <div className={styles.days}>
            {groups.map(([day, dayEvents]) => (
              <section key={day} aria-labelledby={`dia-${day}`}>
                <h2 id={`dia-${day}`} className={styles.dayHeading}>
                  {formatDayHeading(dayEvents[0]!.startsAt, timezone)}
                </h2>
                <ul className={styles.eventList}>
                  {dayEvents.map((event) => {
                    const required = event.requirements.length;
                    const done = event.requirements.filter(
                      (r) => r.fulfilledAt,
                    ).length;
                    return (
                      <li key={event.id}>
                        <Card as="article" className={styles.eventCard}>
                          <span className={styles.eventTime}>
                            {event.allDay
                              ? "Dia inteiro"
                              : formatTime(event.startsAt, timezone)}
                          </span>
                          <div className={styles.eventMain}>
                            <Link
                              to={agendaEventPath(event.id)}
                              className={styles.eventTitle}
                            >
                              {event.title}
                            </Link>
                            <div className={styles.eventMeta}>
                              <AgendaStatusBadge event={event} />
                              {required > 0 && (
                                <span>
                                  {done}/{required} requisitos
                                </span>
                              )}
                              {event.location && <span>{event.location}</span>}
                              {!event.isOwner && (
                                <span>Compartilhado com você</span>
                              )}
                            </div>
                          </div>
                        </Card>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          {list.hasNextPage && (
            <Button
              variant="secondary"
              loading={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              Carregar mais
            </Button>
          )}
        </>
      )}
    </>
  );
}
