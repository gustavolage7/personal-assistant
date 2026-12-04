import { describe, expect, it } from 'vitest';
import { AppError, getUserMessage, isRetryable, toAppError } from '@/lib/errors';

describe('toAppError', () => {
  it('mantém AppError existente', () => {
    const error = new AppError('forbidden');
    expect(toAppError(error)).toBe(error);
  });

  it('classifica falha de fetch (TypeError) como erro de rede', () => {
    expect(toAppError(new TypeError('Failed to fetch')).code).toBe('network');
  });

  it('classifica timeout do AbortSignal', () => {
    expect(toAppError(new DOMException('timeout', 'TimeoutError')).code).toBe('timeout');
  });

  it.each([
    [401, 'unauthenticated'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [503, 'service_unavailable'],
  ] as const)('mapeia status HTTP %i para %s', (status, code) => {
    expect(toAppError({ status, message: 'x' }).code).toBe(code);
  });

  it('usa "unknown" para erros não reconhecidos', () => {
    expect(toAppError('falha').code).toBe('unknown');
  });
});

describe('getUserMessage', () => {
  it('retorna mensagem amigável sem detalhes técnicos', () => {
    const message = getUserMessage(new TypeError('Failed to fetch https://segredo.interno'));
    expect(message).toMatch(/Verifique sua internet/);
    expect(message).not.toMatch(/segredo/);
  });
});

describe('isRetryable', () => {
  it('repete somente falhas transitórias', () => {
    expect(isRetryable(new AppError('network'))).toBe(true);
    expect(isRetryable(new AppError('service_unavailable'))).toBe(true);
    expect(isRetryable(new AppError('forbidden'))).toBe(false);
    expect(isRetryable(new AppError('validation'))).toBe(false);
  });
});
