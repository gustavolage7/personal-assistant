/**
 * Política de senha do Beta (aplicada na interface). O Supabase Auth valida
 * novamente no servidor conforme a configuração do projeto.
 */
export const PASSWORD_MIN_LENGTH = 12;
/** Limite do bcrypt usado pelo Supabase Auth. */
export const PASSWORD_MAX_LENGTH = 72;

export interface PasswordRule {
  id: 'length' | 'letter' | 'number' | 'max';
  label: string;
  test: (password: string) => boolean;
}

export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    id: 'length',
    label: `Pelo menos ${PASSWORD_MIN_LENGTH} caracteres`,
    test: (p) => p.length >= PASSWORD_MIN_LENGTH,
  },
  { id: 'letter', label: 'Pelo menos uma letra', test: (p) => /\p{L}/u.test(p) },
  { id: 'number', label: 'Pelo menos um número', test: (p) => /\d/.test(p) },
  {
    id: 'max',
    label: `No máximo ${PASSWORD_MAX_LENGTH} caracteres`,
    test: (p) => new TextEncoder().encode(p).length <= PASSWORD_MAX_LENGTH,
  },
];

export function unmetPasswordRules(password: string): PasswordRule[] {
  return PASSWORD_RULES.filter((rule) => !rule.test(password));
}
