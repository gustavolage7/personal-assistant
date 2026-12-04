import { Button, CheckboxField, TextField } from '@/components/ui';
import { newRequirementDraft, type RequirementDraft } from '../eventForm';
import styles from '../Agenda.module.css';

interface RequirementsEditorProps {
  value: RequirementDraft[];
  onChange: (value: RequirementDraft[]) => void;
  errors: Record<string, string>;
  disabled?: boolean;
}

/** Lista editável de requisitos (itens/ações de preparação). */
export function RequirementsEditor({ value, onChange, errors, disabled }: RequirementsEditorProps) {
  const update = (index: number, patch: Partial<RequirementDraft>) =>
    onChange(value.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  return (
    <div className={styles.requirements}>
      {value.length === 0 && <p className={styles.muted}>Nenhum requisito. Adicione itens ou ações necessárias.</p>}
      {value.length > 0 && (
        <p className={styles.muted}>Quantidade e unidade são opcionais (ex.: 2 un, 3 kg, 5 m).</p>
      )}
      <ol className={styles.requirementList}>
        {value.map((item, index) => (
          <li key={item.key} className={styles.requirementRow}>
            <TextField
              label={`Requisito ${index + 1}`}
              value={item.text}
              onChange={(e) => update(index, { text: e.target.value })}
              error={errors[`requirements.${index}.text`]}
              maxLength={200}
              disabled={disabled}
              className={styles.requirementText}
            />
            <TextField
              label="Quantidade"
              placeholder="ex.: 2"
              inputMode="decimal"
              value={item.quantity}
              onChange={(e) => update(index, { quantity: e.target.value })}
              error={errors[`requirements.${index}.quantity`]}
              disabled={disabled}
              className={styles.requirementQty}
            />
            <TextField
              label="Unidade"
              placeholder="ex.: un, kg, m, L"
              value={item.unit}
              onChange={(e) => update(index, { unit: e.target.value })}
              error={errors[`requirements.${index}.unit`]}
              maxLength={30}
              disabled={disabled}
              className={styles.requirementUnit}
            />
            <div className={styles.requirementActions}>
              <CheckboxField
                label="Obrigatório"
                checked={item.required}
                onChange={(e) => update(index, { required: e.target.checked })}
                disabled={disabled}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                disabled={disabled}
                aria-label={`Remover requisito ${index + 1}`}
              >
                Remover
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <Button variant="secondary" size="sm" onClick={() => onChange([...value, newRequirementDraft()])} disabled={disabled}>
        + Adicionar requisito
      </Button>
    </div>
  );
}
