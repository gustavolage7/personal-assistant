import { CheckboxField } from '@/components/ui';
import type { AgendaEvent } from '@/domain/agenda';
import { REMINDER_PRESETS } from '@/domain/notifications';
import { getUserMessage } from '@/lib/errors';
import { useSetReminder } from '../hooks/agendaQueries';
import styles from '../Agenda.module.css';

/**
 * Lembretes PESSOAIS: cada pessoa escolhe os seus, sem alterar os de
 * familiares. Aparecem no sino do app (sem e-mail/celular).
 */
export function ReminderSettings({ event }: { event: AgendaEvent }) {
  const setReminder = useSetReminder();
  const active = event.lifecycle === 'planned';

  return (
    <fieldset className={styles.reminders}>
      <legend className={styles.sectionTitle}>Meus lembretes</legend>
      <p className={styles.muted}>
        Avisos aparecem no sino do aplicativo (não por e-mail ou celular). Só você vê estas escolhas.
      </p>
      {setReminder.isError && (
        <p role="alert" className={styles.alert}>
          {getUserMessage(setReminder.error)}
        </p>
      )}
      <div className={styles.reminderOptions}>
        {REMINDER_PRESETS.map((preset) => (
          <CheckboxField
            key={preset.minutes}
            label={preset.label}
            checked={event.myReminders.includes(preset.minutes)}
            disabled={!active || setReminder.isPending}
            onChange={(e) =>
              setReminder.mutate({ eventId: event.id, minutes: preset.minutes, enabled: e.target.checked })
            }
          />
        ))}
      </div>
      {!active && <p className={styles.muted}>Compromissos concluídos ou cancelados não geram lembretes.</p>}
    </fieldset>
  );
}
