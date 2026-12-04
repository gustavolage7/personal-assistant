import type { ButtonVariant } from './Button';
import styles from './Button.module.css';

/** Classes do botão, para links com aparência de botão (ex.: <Link>). */
export function buttonClassName(variant: ButtonVariant = 'primary', size: 'sm' | 'md' = 'md'): string {
  return [styles.button, styles[variant], styles[size]].join(' ');
}
