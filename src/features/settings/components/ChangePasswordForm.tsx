import { useState, type FormEvent } from 'react';
import { Button, FormAlert, PasswordField, useToast } from '@/components/ui';
import { NewPasswordFields } from '@/features/account/components/NewPasswordFields';
import { useChangePassword } from '@/features/account/hooks/accountQueries';
import { changePasswordSchema } from '@/features/account/schemas';
import { AppError, getUserMessage } from '@/lib/errors';
import { fieldErrors } from '@/lib/validation';
import styles from '../pages/SettingsPage.module.css';

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

/** Troca voluntária de senha, confirmando a senha atual antes (reautenticação). */
export function ChangePasswordForm() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const changePassword = useChangePassword();
  const toast = useToast();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changePassword.isPending) return;
    const parsed = changePasswordSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    changePassword.mutate(
      { currentPassword: parsed.data.currentPassword, newPassword: parsed.data.newPassword },
      {
        onSuccess: () => {
          setValues(EMPTY);
          toast.show({ tone: 'success', title: 'Senha alterada.' });
        },
      },
    );
  }

  // Senha atual errada: mensagem específica, sem expor detalhes do servidor.
  const error = changePassword.error;
  const message =
    error instanceof AppError && error.code === 'invalid_credentials'
      ? 'A senha atual está incorreta.'
      : error
        ? getUserMessage(error)
        : null;

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {message && <FormAlert>{message}</FormAlert>}
      <PasswordField
        label="Senha atual"
        name="currentPassword"
        autoComplete="current-password"
        required
        value={values.currentPassword}
        onChange={(event) => setValues((v) => ({ ...v, currentPassword: event.target.value }))}
        error={errors.currentPassword}
        disabled={changePassword.isPending}
      />
      <NewPasswordFields
        newPassword={values.newPassword}
        confirmPassword={values.confirmPassword}
        onChange={(field, value) => setValues((v) => ({ ...v, [field]: value }))}
        errors={errors}
        disabled={changePassword.isPending}
      />
      <div className={styles.actions}>
        <Button type="submit" loading={changePassword.isPending}>
          Alterar senha
        </Button>
      </div>
    </form>
  );
}
