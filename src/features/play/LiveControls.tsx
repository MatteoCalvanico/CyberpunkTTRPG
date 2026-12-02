import { HintInput } from '../../components/ControlHint.tsx';
import { useState } from 'react';
import type { Lang, Translate } from '../../model/types.ts';
import type { SessionState } from '../../play/session.ts';

export interface SessionControls {
  s: SessionState;
  save: (next: SessionState) => void;
  lang: Lang;
  t: Translate;
  readOnly: boolean;
}

// Keep intermediate input such as a minus sign or decimal point local until it is a valid number.
export function LiveNumber({
  value,
  set,
  min,
  max,
  step = 1,
  title,
  readOnly = false,
}: {
  value: number | undefined;
  set: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  title: string;
  readOnly?: boolean;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <HintInput
      type="number"
      aria-label={title}
      inputMode={min !== undefined && min >= 0 && step === 1 ? 'numeric' : 'decimal'}
      min={min}
      max={max}
      step={step}
      readOnly={readOnly}
      value={editing ?? value ?? ''}
      onChange={(e) => {
        const input = e.currentTarget;
        setEditing(input.value);
        if (input.value !== '' && input.validity.valid && Number.isFinite(input.valueAsNumber))
          set(input.valueAsNumber);
      }}
      onBlur={() => setEditing(null)}
    />
  );
}

export function woundName(band: number, t: Translate) {
  if (band < 0) return t('Unhurt', 'Illeso');
  if (band === 0) return t('Light', 'Leggera');
  if (band === 1) return t('Serious', 'Grave');
  if (band === 2) return t('Critical', 'Critica');
  if (band > 11) return t('Beyond the printed scale', 'Oltre la scala del manuale');
  return t('Mortal', 'Mortale') + ' ' + (band - 3);
}
