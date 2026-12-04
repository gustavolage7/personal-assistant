import styles from './Spinner.module.css';

interface SpinnerProps {
  size?: 'sm' | 'md';
  label?: string;
  /** Quando o contexto já anuncia o carregamento (ex.: botão com aria-busy). */
  decorative?: boolean;
}

export function Spinner({ size = 'md', label = 'Carregando', decorative = false }: SpinnerProps) {
  if (decorative) {
    return <span className={`${styles.spinner} ${styles[size]}`} aria-hidden="true" />;
  }
  return (
    <span role="status" className={styles.wrapper}>
      <span className={`${styles.spinner} ${styles[size]}`} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
