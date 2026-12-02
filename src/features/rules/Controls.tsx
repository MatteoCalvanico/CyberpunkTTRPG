import { HintButton, HintInput } from '../../components/ControlHint.tsx';
import { unavailable } from '../../components/unavailable.ts';
import type { Translate } from '../../model/types.ts';
import React, { useId, useState } from 'react';

export function Section({
  title,
  reference,
  action,
  children,
  className = '',
}: {
  title: string;
  reference?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section className={'panel rules-panel ' + className} aria-labelledby={id}>
      <header className="rules-head">
        <div>
          <h3 id={id}>{title}</h3>
          {reference && <small>{reference}</small>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Metrics({ rows }: { rows: ReadonlyArray<readonly [string, React.ReactNode]> }) {
  return (
    <dl className="rules-metrics">
      {rows.map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Budget({
  spent,
  budget,
  t,
}: {
  spent: number;
  budget: number | null;
  t: Translate;
}) {
  const remaining = budget == null ? null : budget - spent;
  return (
    <div className={'rules-budget' + (remaining !== null && remaining < 0 ? ' over' : '')}>
      <div>
        <span>{t('Assigned', 'Assegnati')}</span>{' '}
        <b>
          {spent} / {budget ?? '—'}
        </b>
      </div>
      <progress
        max={Math.max(1, budget ?? 1)}
        value={Math.max(0, spent)}
        aria-label={t('Assigned points', 'Punti assegnati')}
      />
      <div aria-live="polite">
        <b>{remaining ?? '—'}</b> {t('left', 'residui')}
      </div>
    </div>
  );
}

interface NumberProps {
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  label: string;
  step?: number;
  locked?: string;
  id?: string;
}
export function NumberBox({
  value,
  onChange,
  min,
  max,
  label,
  step = 1,
  locked,
  id,
  ...props
}: NumberProps) {
  // Retain intermediate text like “1” while entering 10 into a minimum-2 field.
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <HintInput
      {...props}
      id={id}
      readOnly={!!locked}
      data-disabled-reason={locked || undefined}
      type="number"
      step={step}
      min={min}
      max={max}
      aria-label={label}
      inputMode={step === 1 ? 'numeric' : 'decimal'}
      value={editing ?? value ?? ''}
      onFocus={(e) => setEditing(e.target.value)}
      onChange={(e) => {
        setEditing(e.target.value);
        if (e.target.value === '') onChange(null);
        else if (e.target.validity.valid) onChange(e.target.valueAsNumber);
      }}
      onBlur={() => setEditing(null)}
    />
  );
}

export function Stepper({
  label,
  value,
  min = 0,
  max = 10,
  maxReason,
  onChange,
  t,
}: NumberProps & { t: Translate; maxReason?: string }) {
  const n = value ?? 0;
  const lower = t(`The minimum for ${label} is ${min}.`, `Il minimo per ${label} è ${min}.`);
  const upper =
    maxReason ?? t(`The maximum for ${label} is ${max}.`, `Il massimo per ${label} è ${max}.`);
  return (
    <div className="rules-stepper">
      <HintButton
        type="button"
        {...unavailable(n <= min && lower)}
        aria-label={t('Decrease', 'Riduci') + ' ' + label}
        onClick={() => onChange(Math.max(min, n - 1))}
      >
        −
      </HintButton>
      <NumberBox
        label={label}
        value={value}
        min={min}
        max={max}
        locked={max < min || (max === min && n === min) ? upper : undefined}
        onChange={onChange}
      />
      <HintButton
        type="button"
        {...unavailable((n >= max || max < min) && upper)}
        aria-label={t('Increase', 'Aumenta') + ' ' + label}
        onClick={() => onChange(Math.max(min, Math.min(max, n + 1)))}
      >
        +
      </HintButton>
    </div>
  );
}

export function Signal({ level }: { level: number | null | undefined }) {
  return (
    <span aria-hidden="true" className="rules-signal">
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} className={i < (level || 0) ? 'lit' : ''} />
      ))}
    </span>
  );
}
