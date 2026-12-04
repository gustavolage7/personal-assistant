import { useState, type FormEvent } from 'react';
import { Button, CheckboxField, FormAlert } from '@/components/ui';
import type { BetaNotice } from '@/domain/onboarding';
import { useAcceptBetaNotice } from '@/features/account/hooks/accountQueries';
import { getUserMessage } from '@/lib/errors';
import styles from '../pages/Onboarding.module.css';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' });

/** Aviso de ambiente experimental com ciência explícita (doc 03). */
export function NoticeStep({ notice }: { notice: BetaNotice }) {
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string>();
  const accept = useAcceptBetaNotice();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (accept.isPending) return;
    if (!checked) {
      setError('Marque a caixa para confirmar que leu o aviso.');
      return;
    }
    setError(undefined);
    accept.mutate(notice.version);
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <section className={styles.notice} aria-labelledby="notice-title">
        <h2 id="notice-title" className={styles.noticeTitle}>
          Aviso importante
        </h2>
        <p>{notice.text}</p>
        <p className={styles.meta}>
          Versão {notice.version} · publicada em {dateFormatter.format(notice.publishedAt)}
        </p>
      </section>

      {accept.isError && <FormAlert>{getUserMessage(accept.error)}</FormAlert>}

      <CheckboxField
        label="Li o aviso e estou ciente de que este é um ambiente experimental, onde devo usar apenas dados fictícios ou genéricos."
        checked={checked}
        onChange={(event) => setChecked(event.target.checked)}
        error={error}
        disabled={accept.isPending}
      />
      <Button type="submit" loading={accept.isPending}>
        Continuar
      </Button>
    </form>
  );
}
