import { useState, type FormEvent } from 'react';
import { Button, CheckboxField, FormAlert, TextAreaField, TextField } from '@/components/ui';
import type { AgendaEventInput } from '@/domain/agenda';
import { getUserMessage } from '@/lib/errors';
import { eventFormSchema, formErrors, formToInput, type EventFormValues } from '../eventForm';
import { RequirementsEditor } from './RequirementsEditor';
import styles from '../Agenda.module.css';

interface EventFormProps {
  initial: EventFormValues;
  timezone: string;
  submitLabel: string;
  saving: boolean;
  error: unknown;
  onSubmit: (input: AgendaEventInput) => void;
  onCancel: () => void;
}

/**
 * Cadastro simples ou completo (doc 04). Alternar o modo não apaga dados:
 * requisitos e motivo ficam guardados mesmo quando ocultos.
 */
export function EventForm({ initial, timezone, submitLabel, saving, error, onSubmit, onCancel }: EventFormProps) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof EventFormValues>(key: K, value: EventFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const parsed = eventFormSchema.safeParse(values);
    if (!parsed.success) {
      const next = formErrors(parsed.error);
      setErrors(next);
      // Erro em seção oculta: mostra o modo completo.
      if (Object.keys(next).some((k) => k.startsWith('requirements') || k === 'reason')) set('kind', 'complete');
      return;
    }
    setErrors({});
    onSubmit(formToInput(parsed.data, timezone));
  }

  const complete = values.kind === 'complete';

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {error != null && <FormAlert>{getUserMessage(error)}</FormAlert>}

      <fieldset className={styles.modeSwitch}>
        <legend className="sr-only">Tipo de cadastro</legend>
        {(['simple', 'complete'] as const).map((kind) => (
          <label key={kind} className={values.kind === kind ? styles.modeActive : styles.mode}>
            <input
              type="radio"
              name="kind"
              value={kind}
              checked={values.kind === kind}
              onChange={() => set('kind', kind)}
              className="sr-only"
            />
            {kind === 'simple' ? 'Simples' : 'Completo'}
          </label>
        ))}
      </fieldset>

      <section className={styles.formSection} aria-labelledby="sec-activity">
        <h2 id="sec-activity" className={styles.sectionTitle}>
          {complete ? '1. Atividade' : 'Atividade'}
        </h2>
        <TextField
          label="Título"
          required
          maxLength={120}
          value={values.title}
          onChange={(e) => set('title', e.target.value)}
          error={errors.title}
          hint="Use descrições genéricas, ex.: “Ir ao médico”."
        />
        <div className={styles.row}>
          <TextField
            label="Data"
            type="date"
            required
            value={values.date}
            onChange={(e) => set('date', e.target.value)}
            error={errors.date}
          />
          {!values.allDay && (
            <>
              <TextField
                label="Início"
                type="time"
                required
                value={values.startTime}
                onChange={(e) => set('startTime', e.target.value)}
                error={errors.startTime}
              />
              <TextField
                label="Término"
                type="time"
                value={values.endTime}
                onChange={(e) => set('endTime', e.target.value)}
                error={errors.endTime}
              />
            </>
          )}
        </div>
        <CheckboxField label="Dia inteiro" checked={values.allDay} onChange={(e) => set('allDay', e.target.checked)} />
        <TextField
          label="Local"
          maxLength={200}
          value={values.location}
          onChange={(e) => set('location', e.target.value)}
          error={errors.location}
        />
        <TextAreaField
          label="Descrição"
          maxLength={2000}
          value={values.description}
          onChange={(e) => set('description', e.target.value)}
          error={errors.description}
        />
      </section>

      {complete && (
        <>
          <section className={styles.formSection} aria-labelledby="sec-requirements">
            <h2 id="sec-requirements" className={styles.sectionTitle}>
              2. Requisitos
            </h2>
            <RequirementsEditor
              value={values.requirements}
              onChange={(requirements) => set('requirements', requirements)}
              errors={errors}
              disabled={saving}
            />
          </section>
          <section className={styles.formSection} aria-labelledby="sec-reason">
            <h2 id="sec-reason" className={styles.sectionTitle}>
              3. Motivo da atividade
            </h2>
            <TextAreaField
              label="Motivo (opcional)"
              maxLength={1000}
              value={values.reason}
              onChange={(e) => set('reason', e.target.value)}
              error={errors.reason}
            />
          </section>
        </>
      )}

      <p className={styles.muted}>Fuso horário: {timezone}</p>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
