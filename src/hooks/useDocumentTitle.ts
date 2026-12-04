import { useEffect } from 'react';

const APP_NAME = 'Assistente Pessoal · Beta';

/** Atualiza o título da aba (importante para leitores de tela ao navegar). */
export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);
}
