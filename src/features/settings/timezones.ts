import type { SelectOption } from '@/components/ui';

/** Fusos do Brasil (os mais prováveis no Beta). O servidor valida o nome IANA. */
const BRAZIL_TIMEZONES: readonly SelectOption[] = [
  { value: 'America/Sao_Paulo', label: 'Brasília (America/Sao_Paulo)' },
  { value: 'America/Bahia', label: 'Bahia (America/Bahia)' },
  { value: 'America/Fortaleza', label: 'Fortaleza (America/Fortaleza)' },
  { value: 'America/Recife', label: 'Recife (America/Recife)' },
  { value: 'America/Belem', label: 'Belém (America/Belem)' },
  { value: 'America/Manaus', label: 'Manaus (America/Manaus)' },
  { value: 'America/Cuiaba', label: 'Cuiabá (America/Cuiaba)' },
  { value: 'America/Campo_Grande', label: 'Campo Grande (America/Campo_Grande)' },
  { value: 'America/Porto_Velho', label: 'Porto Velho (America/Porto_Velho)' },
  { value: 'America/Boa_Vista', label: 'Boa Vista (America/Boa_Vista)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco (America/Rio_Branco)' },
  { value: 'America/Noronha', label: 'Fernando de Noronha (America/Noronha)' },
];

/** Opções de fuso, garantindo que o valor atual (mesmo fora da lista) apareça. */
export function timezoneOptions(current?: string): SelectOption[] {
  const options = [...BRAZIL_TIMEZONES];
  if (current && !options.some((o) => o.value === current)) options.push({ value: current, label: current });
  return options;
}
