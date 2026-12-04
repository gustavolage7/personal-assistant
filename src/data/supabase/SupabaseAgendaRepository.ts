import type { SupabaseClient } from '@supabase/supabase-js';
import type { AgendaListParams, AgendaPage, AgendaRepository } from '@/data/contracts';
import type { RecordVisibility } from '@/domain/access';
import type {
  AgendaEvent,
  AgendaEventInput,
  AgendaKind,
  AgendaLifecycle,
} from '@/domain/agenda';
import { AppError } from '@/lib/errors';
import { fromAuthError, fromPostgrestError } from './errors';

const SELECT = `
  id, owner_user_id, title, description, location, starts_at, ends_at, all_day, timezone,
  reason, status, kind, visibility, updated_at,
  agenda_requirements (id, text, quantity, unit, required, fulfilled_at, sort_order),
  agenda_event_shares (user_id, permission),
  agenda_reminder_preferences (offset_minutes, enabled)
`;

interface EventRow {
  id: string;
  owner_user_id: string;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  timezone: string;
  reason: string | null;
  status: AgendaLifecycle;
  kind: AgendaKind;
  visibility: RecordVisibility;
  updated_at: string;
  agenda_requirements: {
    id: string;
    text: string;
    quantity: number | string | null;
    unit: string | null;
    required: boolean;
    fulfilled_at: string | null;
    sort_order: number;
  }[];
  agenda_event_shares: { user_id: string; permission: 'read' | 'edit' }[];
  /** RLS devolve somente as preferências do próprio usuário. */
  agenda_reminder_preferences: { offset_minutes: number; enabled: boolean }[];
}

function toEvent(row: EventRow, userId: string): AgendaEvent {
  const isOwner = row.owner_user_id === userId;
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    title: row.title,
    description: row.description,
    location: row.location,
    startsAt: new Date(row.starts_at),
    endsAt: row.ends_at ? new Date(row.ends_at) : null,
    allDay: row.all_day,
    timezone: row.timezone,
    reason: row.reason,
    lifecycle: row.status,
    kind: row.kind,
    visibility: row.visibility,
    requirements: [...row.agenda_requirements]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((r) => ({
        id: r.id,
        text: r.text,
        quantity: r.quantity === null ? null : Number(r.quantity),
        unit: r.unit,
        required: r.required,
        fulfilledAt: r.fulfilled_at ? new Date(r.fulfilled_at) : null,
      })),
    isOwner,
    canEdit:
      isOwner ||
      (row.visibility === 'selected' &&
        row.agenda_event_shares.some((s) => s.user_id === userId && s.permission === 'edit')),
    myReminders: row.agenda_reminder_preferences.filter((r) => r.enabled).map((r) => r.offset_minutes),
    updatedAt: new Date(row.updated_at),
  };
}

/** Escapa curingas do ILIKE para a busca ser literal. */
function likePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export class SupabaseAgendaRepository implements AgendaRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  private async userId(): Promise<string> {
    const { data, error } = await this.client.auth.getSession();
    if (error) throw fromAuthError(error);
    if (!data.session) throw new AppError('unauthenticated');
    return data.session.user.id;
  }

  async list(params: AgendaListParams): Promise<AgendaPage> {
    const userId = await this.userId();
    let query = this.client.from('agenda_events').select(SELECT);
    const now = params.now.toISOString();
    if (params.range) {
      query = query.gte('starts_at', params.range.from.toISOString()).lt('starts_at', params.range.to.toISOString());
    } else if (params.period === 'upcoming') {
      query = query.gte('starts_at', now);
    } else if (params.period === 'past') {
      query = query.lt('starts_at', now);
    }
    const search = params.search?.trim();
    if (search) query = query.ilike('title', likePattern(search));

    const { data, error } = await query
      .order('starts_at', { ascending: params.range !== undefined || params.period !== 'past' })
      .order('id')
      .range(params.offset, params.offset + params.limit); // 1 a mais para saber se há próxima página
    if (error) throw fromPostgrestError(error);

    const rows = (data ?? []) as unknown as EventRow[];
    return {
      items: rows.slice(0, params.limit).map((row) => toEvent(row, userId)),
      hasMore: rows.length > params.limit,
    };
  }

  async get(id: string): Promise<AgendaEvent | null> {
    const userId = await this.userId();
    const { data, error } = await this.client.from('agenda_events').select(SELECT).eq('id', id).maybeSingle();
    if (error) {
      // id malformado: trata como inexistente (não revela nada).
      if (error.code === '22P02') return null;
      throw fromPostgrestError(error);
    }
    return data ? toEvent(data as unknown as EventRow, userId) : null;
  }

  async save(id: string | null, input: AgendaEventInput): Promise<string> {
    const { data, error } = await this.client.rpc('save_agenda_event', {
      p_event_id: id,
      p_event: {
        title: input.title,
        description: input.description ?? '',
        location: input.location ?? '',
        starts_at: input.startsAt.toISOString(),
        ends_at: input.endsAt ? input.endsAt.toISOString() : '',
        all_day: input.allDay,
        timezone: input.timezone,
        reason: input.reason ?? '',
        kind: input.kind,
      },
      p_requirements: input.requirements.map((r) => ({
        id: r.id ?? '',
        text: r.text,
        quantity: r.quantity === null ? '' : String(r.quantity),
        unit: r.unit ?? '',
        required: r.required,
      })),
    });
    if (error) throw fromPostgrestError(error);
    return data as string;
  }

  async setLifecycle(id: string, lifecycle: AgendaLifecycle): Promise<void> {
    const { data, error } = await this.client
      .from('agenda_events')
      .update({ status: lifecycle })
      .eq('id', id)
      .select('id');
    if (error) throw fromPostgrestError(error);
    if (!data?.length) throw new AppError('forbidden');
  }

  async setRequirementFulfilled(requirementId: string, fulfilled: boolean): Promise<void> {
    const { data, error } = await this.client
      .from('agenda_requirements')
      .update({ fulfilled_at: fulfilled ? new Date().toISOString() : null })
      .eq('id', requirementId)
      .select('id');
    if (error) throw fromPostgrestError(error);
    if (!data?.length) throw new AppError('forbidden');
  }

  async remove(id: string): Promise<void> {
    const { data, error } = await this.client.from('agenda_events').delete().eq('id', id).select('id');
    if (error) throw fromPostgrestError(error);
    if (!data?.length) throw new AppError('forbidden');
  }

  async setReminder(eventId: string, offsetMinutes: number, enabled: boolean): Promise<void> {
    if (enabled) {
      const { error } = await this.client
        .from('agenda_reminder_preferences')
        .upsert({ event_id: eventId, offset_minutes: offsetMinutes, enabled: true }, {
          onConflict: 'event_id,recipient_user_id,offset_minutes',
          ignoreDuplicates: true,
        });
      if (error) throw fromPostgrestError(error);
      return;
    }
    const { error } = await this.client
      .from('agenda_reminder_preferences')
      .delete()
      .eq('event_id', eventId)
      .eq('offset_minutes', offsetMinutes);
    if (error) throw fromPostgrestError(error);
  }
}
