import { describe, expect, it } from 'vitest';
import { agendaStatus, type AgendaRequirement } from '@/domain/agenda';
import { startOfTodayUtc, utcToZoned, zonedToUtc } from '@/lib/datetime';

const req = (required: boolean, fulfilled: boolean): AgendaRequirement => ({
  id: String(Math.random()),
  text: 'x',
  quantity: null,
  unit: null,
  required,
  fulfilledAt: fulfilled ? new Date() : null,
});

describe('agendaStatus', () => {
  it('sem requisitos obrigatórios fica planejado (não bloqueia)', () => {
    expect(agendaStatus({ lifecycle: 'planned', requirements: [] })).toBe('planned');
    expect(agendaStatus({ lifecycle: 'planned', requirements: [req(false, false)] })).toBe('planned');
  });
  it('obrigatório pendente = preparação pendente', () => {
    expect(agendaStatus({ lifecycle: 'planned', requirements: [req(true, true), req(true, false)] })).toBe('preparing');
  });
  it('obrigatórios atendidos = pronto, mas não concluído', () => {
    expect(agendaStatus({ lifecycle: 'planned', requirements: [req(true, true), req(false, false)] })).toBe('ready');
  });
  it('concluído/cancelado só por ação explícita prevalecem', () => {
    expect(agendaStatus({ lifecycle: 'done', requirements: [req(true, false)] })).toBe('done');
    expect(agendaStatus({ lifecycle: 'cancelled', requirements: [] })).toBe('cancelled');
  });
});

describe('datetime com fuso', () => {
  it('converte horário de São Paulo (UTC-3) para UTC e volta', () => {
    const utc = zonedToUtc('2026-12-10', '14:30', 'America/Sao_Paulo');
    expect(utc.toISOString()).toBe('2026-12-10T17:30:00.000Z');
    expect(utcToZoned(utc, 'America/Sao_Paulo')).toEqual({ date: '2026-12-10', time: '14:30' });
  });
  it('respeita horário de verão (Nova York, inverno x verão)', () => {
    expect(zonedToUtc('2026-01-15', '09:00', 'America/New_York').toISOString()).toBe('2026-01-15T14:00:00.000Z');
    expect(zonedToUtc('2026-07-15', '09:00', 'America/New_York').toISOString()).toBe('2026-07-15T13:00:00.000Z');
  });
  it('início do dia no fuso do usuário', () => {
    const now = new Date('2026-12-10T02:00:00Z'); // ainda dia 9 em São Paulo
    expect(startOfTodayUtc('America/Sao_Paulo', now).toISOString()).toBe('2026-12-09T03:00:00.000Z');
  });
});
