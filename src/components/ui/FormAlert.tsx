import type { ReactNode } from 'react';
import styles from './FormAlert.module.css';

/** Mensagem no topo de um formulário (erro geral ou informação). */
export function FormAlert({ tone = 'error', children }: { tone?: 'error' | 'info' | 'success'; children: ReactNode }) {
  return (
    <div className={`${styles.alert} ${styles[tone]}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
