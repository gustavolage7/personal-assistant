/**
 * Conversões entre horário "de parede" em um fuso IANA e instantes UTC, sem
 * bibliotecas externas (Intl). Trata horário de verão pela diferença real do
 * fuso no instante calculado.
 */

function partsInZone(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) map[part.type] = part.value;
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

/** Diferença (ms) entre o horário local do fuso e o UTC no instante dado. */
function zoneOffset(date: Date, timeZone: string): number {
  const p = partsInZone(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** "2026-12-10" + "14:30" no fuso → instante UTC. */
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  let result = wall - zoneOffset(new Date(wall), timeZone);
  // Segunda passada corrige mudanças de offset (horário de verão).
  result = wall - zoneOffset(new Date(result), timeZone);
  return new Date(result);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Instante UTC → { date: "YYYY-MM-DD", time: "HH:mm" } no fuso. */
export function utcToZoned(date: Date, timeZone: string): { date: string; time: string } {
  const p = partsInZone(date, timeZone);
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` };
}

/** Início do dia (00:00) de hoje no fuso, como instante UTC. */
export function startOfTodayUtc(timeZone: string, now = new Date()): Date {
  return zonedToUtc(utcToZoned(now, timeZone).date, '00:00', timeZone);
}

export function formatDayHeading(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

export function formatTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit' }).format(date);
}

export function formatDateTime(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone, dateStyle: 'full', timeStyle: 'short' }).format(date);
}

export function formatDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone, dateStyle: 'full' }).format(date);
}
