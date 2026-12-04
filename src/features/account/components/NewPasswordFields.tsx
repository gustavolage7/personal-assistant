import { PasswordField } from '@/components/ui';
import { PASSWORD_RULES } from '@/domain/password';
import styles from './NewPasswordFields.module.css';

interface NewPasswordFieldsProps {
  newPassword: string;
  confirmPassword: string;
  onChange: (field: 'newPassword' | 'confirmPassword', value: string) => void;
  errors: Record<string, string>;
  disabled?: boolean;
}

/** Nova senha + confirmação, com os requisitos visíveis enquanto digita. */
export function NewPasswordFields({ newPassword, confirmPassword, onChange, errors, disabled }: NewPasswordFieldsProps) {
  return (
    <>
      <PasswordField
        label="Nova senha"
        name="newPassword"
        autoComplete="new-password"
        required
        value={newPassword}
        onChange={(event) => onChange('newPassword', event.target.value)}
        error={errors.newPassword}
        disabled={disabled}
      />
      <ul className={styles.rules} aria-label="Requisitos da senha">
        {PASSWORD_RULES.map((rule) => {
          const met = newPassword.length > 0 && rule.test(newPassword);
          return (
            <li key={rule.id} className={met ? styles.met : undefined}>
              <span aria-hidden="true">{met ? '✓' : '•'}</span> {rule.label}
              <span className="sr-only">{met ? ' (atendido)' : ' (pendente)'}</span>
            </li>
          );
        })}
      </ul>
      <PasswordField
        label="Confirme a nova senha"
        name="confirmPassword"
        autoComplete="new-password"
        required
        value={confirmPassword}
        onChange={(event) => onChange('confirmPassword', event.target.value)}
        error={errors.confirmPassword}
        disabled={disabled}
      />
    </>
  );
}
