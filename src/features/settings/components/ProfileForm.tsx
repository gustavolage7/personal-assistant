import { useState, type FormEvent } from 'react';
import { Button, FormAlert, SelectField, TextField, useToast } from '@/components/ui';
import type { Profile } from '@/domain/profile';
import { useUpdateProfile } from '@/features/account/hooks/accountQueries';
import { profileSchema } from '@/features/account/schemas';
import { getUserMessage } from '@/lib/errors';
import { fieldErrors } from '@/lib/validation';
import { timezoneOptions } from '../timezones';
import styles from '../pages/SettingsPage.module.css';

const LANGUAGE_OPTIONS = [{ value: 'pt-BR', label: 'Português (Brasil)' }] as const;

export function ProfileForm({ profile }: { profile: Profile }) {
  const [values, setValues] = useState({ displayName: profile.displayName, timezone: profile.timezone });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const update = useUpdateProfile();
  const toast = useToast();

  const dirty = values.displayName.trim() !== profile.displayName || values.timezone !== profile.timezone;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (update.isPending) return;
    const parsed = profileSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    update.mutate(parsed.data, {
      onSuccess: (saved) => {
        setValues({ displayName: saved.displayName, timezone: saved.timezone });
        toast.show({ tone: 'success', title: 'Perfil atualizado.' });
      },
    });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {update.isError && <FormAlert>{getUserMessage(update.error)}</FormAlert>}
      <TextField
        label="Nome de exibição"
        name="displayName"
        autoComplete="nickname"
        required
        maxLength={80}
        value={values.displayName}
        onChange={(event) => setValues((v) => ({ ...v, displayName: event.target.value }))}
        error={errors.displayName}
        disabled={update.isPending}
      />
      <SelectField
        label="Fuso horário"
        name="timezone"
        hint="Usado para exibir datas e lembretes."
        options={timezoneOptions(values.timezone)}
        value={values.timezone}
        onChange={(event) => setValues((v) => ({ ...v, timezone: event.target.value }))}
        error={errors.timezone}
        disabled={update.isPending}
      />
      <SelectField
        label="Idioma"
        name="language"
        hint="O Beta está disponível somente em português."
        options={LANGUAGE_OPTIONS}
        value="pt-BR"
        disabled
      />
      <div className={styles.actions}>
        <Button type="submit" loading={update.isPending} disabled={!dirty}>
          Salvar perfil
        </Button>
      </div>
    </form>
  );
}
