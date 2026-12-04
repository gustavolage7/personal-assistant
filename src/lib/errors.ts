/**
 * Tratamento central de erros. Toda falha que chega à interface passa por
 * `toAppError`, que a normaliza em um código conhecido; `getUserMessage`
 * produz um texto amigável em PT-BR sem expor detalhes técnicos.
 */
export type AppErrorCode =
  | 'network'
  | 'timeout'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'service_unavailable'
  | 'config'
  | 'invalid_credentials'
  | 'rate_limited'
  | 'weak_password'
  | 'same_password'
  | 'reauthentication_required'
  | 'unknown';

export class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, message?: string, options?: { cause?: unknown }) {
    super(message ?? code, options);
    this.name = 'AppError';
    this.code = code;
  }
}

const USER_MESSAGES: Record<AppErrorCode, string> = {
  network: 'Não foi possível conectar. Verifique sua internet e tente novamente.',
  timeout: 'O servidor demorou para responder. Tente novamente em instantes.',
  unauthenticated: 'Sua sessão expirou. Entre novamente para continuar.',
  forbidden: 'Você não tem permissão para acessar este conteúdo.',
  not_found: 'O conteúdo solicitado não foi encontrado.',
  validation: 'Alguns dados estão inválidos. Revise e tente novamente.',
  service_unavailable: 'O serviço está temporariamente indisponível. Tente novamente mais tarde.',
  config: 'O aplicativo não está configurado corretamente. Contate o responsável pelos testes.',
  // Genérica de propósito: não revela se a conta existe.
  invalid_credentials: 'E-mail ou senha incorretos.',
  rate_limited: 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.',
  weak_password: 'A senha não atende aos requisitos de segurança. Escolha uma senha mais forte.',
  same_password: 'A nova senha precisa ser diferente da atual.',
  reauthentication_required: 'Por segurança, saia e entre novamente antes de alterar a senha.',
  unknown: 'Ocorreu um erro inesperado. Tente novamente.',
};

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  if (error instanceof DOMException) {
    if (error.name === 'TimeoutError') return new AppError('timeout', error.message, { cause: error });
    if (error.name === 'AbortError') return new AppError('timeout', error.message, { cause: error });
  }

  // fetch() rejeita com TypeError quando não há rede / DNS / CORS.
  if (error instanceof TypeError) return new AppError('network', error.message, { cause: error });

  const status = extractStatus(error);
  if (status === 429) return new AppError('rate_limited', undefined, { cause: error });
  if (status === 401) return new AppError('unauthenticated', undefined, { cause: error });
  if (status === 403) return new AppError('forbidden', undefined, { cause: error });
  if (status === 404) return new AppError('not_found', undefined, { cause: error });
  if (status !== undefined && status >= 500) {
    return new AppError('service_unavailable', undefined, { cause: error });
  }

  return new AppError('unknown', error instanceof Error ? error.message : undefined, { cause: error });
}

export function getUserMessage(error: unknown): string {
  return USER_MESSAGES[toAppError(error).code];
}

export function isRetryable(error: unknown): boolean {
  const { code } = toAppError(error);
  return code === 'network' || code === 'timeout' || code === 'service_unavailable';
}

function extractStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const candidate = (error as { status?: unknown }).status;
  return typeof candidate === 'number' ? candidate : undefined;
}
