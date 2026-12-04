import { z } from 'zod';
import type { AgendaEvent, AgendaEventInput, AgendaKind } from '@/domain/agenda';
import { utcToZoned, zonedToUtc } from '@/lib/datetime';

export interface RequirementDraft {
  /** Chave local estável para a lista (não vai ao servidor). */
  key: string;
  id?: string;
  text: string;
  quantity: string;
  unit: string;
  required: boolean;
}

export interface EventFormValues {
  title: string;
  date: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  location: string;
  description: string;
  kind: AgendaKind;
  reason: string;
  requirements: RequirementDraft[];
}

let draftCounter = 0;
export function newRequirementDraft(): RequirementDraft {
  draftCounter += 1;
  return { key: `novo-${draftCounter}`, text: '', quantity: '', unit: '', required: true };
}

export function emptyEventForm(today: string): EventFormValues {
  return {
    title: '',
    date: today,
    allDay: false,
    startTime: '09:00',
    endTime: '',
    location: '',
    description: '',
    kind: 'simple',
    reason: '',
    requirements: [],
  };
}

export function eventToForm(event: AgendaEvent): EventFormValues {
  const start = utcToZoned(event.startsAt, event.timezone);
  return {
    title: event.title,
    date: start.date,
    allDay: event.allDay,
    startTime: event.allDay ? '09:00' : start.time,
    endTime: event.endsAt && !event.allDay ? utcToZoned(event.endsAt, event.timezone).time : '',
    location: event.location ?? '',
    description: event.description ?? '',
    kind: event.kind,
    reason: event.reason ?? '',
    requirements: event.requirements.map((r) => ({
      key: r.id,
      id: r.id,
      text: r.text,
      quantity: r.quantity === null ? '' : String(r.quantity).replace('.', ','),
      unit: r.unit ?? '',
      required: r.required,
    })),
  };
}

const optionalText = (max: number, message: string) => z.string().trim().max(max, message);
const quantity = z
  .string()
  .trim()
  .refine((v) => v === '' || (/^\d+([.,]\d{1,3})?$/.test(v) && Number(v.replace(',', '.')) > 0), {
    message: 'Use um número positivo (ex.: 2 ou 1,5).',
  });

export const eventFormSchema = z
  .object({
    title: z.string().trim().min(1, 'Informe o título.').max(120, 'Use no máximo 120 caracteres.'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data.'),
    allDay: z.boolean(),
    startTime: z.string(),
    endTime: z.string(),
    location: optionalText(200, 'Use no máximo 200 caracteres.'),
    description: optionalText(2000, 'Use no máximo 2000 caracteres.'),
    kind: z.enum(['simple', 'complete']),
    reason: optionalText(1000, 'Use no máximo 1000 caracteres.'),
    requirements: z.array(
      z.object({
        key: z.string(),
        id: z.string().optional(),
        text: z.string().trim().min(1, 'Descreva o requisito.').max(200, 'Use no máximo 200 caracteres.'),
        quantity,
        unit: optionalText(30, 'Use no máximo 30 caracteres.'),
        required: z.boolean(),
      }),
    ),
  })
  .superRefine((v, ctx) => {
    if (v.allDay) return;
    if (!/^\d{2}:\d{2}$/.test(v.startTime)) {
      ctx.addIssue({ code: 'custom', path: ['startTime'], message: 'Informe o horário.' });
    }
    if (v.endTime && v.endTime <= v.startTime) {
      ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'O término deve ser depois do início.' });
    }
  });

/** Erros por caminho completo, ex.: "requirements.0.text". */
export function formErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) result[issue.path.join('.')] ??= issue.message;
  return result;
}

export function formToInput(values: z.output<typeof eventFormSchema>, timezone: string): AgendaEventInput {
  const startsAt = zonedToUtc(values.date, values.allDay ? '00:00' : values.startTime, timezone);
  const endsAt = !values.allDay && values.endTime ? zonedToUtc(values.date, values.endTime, timezone) : null;
  const orNull = (v: string) => (v === '' ? null : v);
  return {
    title: values.title,
    description: orNull(values.description),
    location: orNull(values.location),
    startsAt,
    endsAt,
    allDay: values.allDay,
    timezone,
    reason: orNull(values.reason),
    kind: values.kind,
    requirements: values.requirements.map((r) => ({
      id: r.id,
      text: r.text,
      quantity: r.quantity === '' ? null : Number(r.quantity.replace(',', '.')),
      unit: orNull(r.unit),
      required: r.required,
    })),
  };
}
