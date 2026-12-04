import { useState, type FormEvent } from 'react';
import { Button, FormAlert, useToast } from '@/components/ui';
import { NewPasswordFields } from '@/features/account/components/NewPasswordFields';
import { useChangePassword } from '@/features/account/hooks/accountQueries';
import { newPasswordSchema } from '@/features/account/schemas';
import { getUserMessage } from '@/lib/errors';
import { fieldErrors } from '@/lib/validation';
import styles from '../pages/Onboarding.module.css';

/** Troca obrigatória da senha provisória (doc 03). */
export function TemporaryPasswordStep() {
  const [values, setValues] = useState({ newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const changePassword = useChangePassword();
  const toast = useToast();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changePassword.isPending) return;
    const parsed = newPasswordSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    changePassword.mutate(
      { newPassword: parsed.data.newPassword },
      { onSuccess: () => toast.show({ tone: 'success', title: 'Senha definida com sucesso.' }) },
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <p className={styles.text}>
        Você entrou com uma senha provisória. Defina agora a sua senha pessoal — a provisória deixará de
        funcionar.
      </p>
      {changePassword.isError && <FormAlert>{getUserMessage(changePassword.error)}</FormAlert>}
      <NewPasswordFields
        newPassword={values.newPassword}
        confirmPassword={values.confirmPassword}
        onChange={(field, value) => setValues((v) => ({ ...v, [field]: value }))}
        errors={errors}
        disabled={changePassword.isPending}
      />
      <Button type="submit" loading={changePassword.isPending || changePassword.isSuccess}>
        Definir senha e entrar
      </Button>
    </form>
  );
}
