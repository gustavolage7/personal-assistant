import type { z } from 'zod';

/** Primeira mensagem de erro de cada campo, para exibir junto ao input. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_form');
    result[key] ??= issue.message;
  }
  return result;
}
