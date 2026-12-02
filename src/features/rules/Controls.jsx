import React, { useId, useState } from 'react';

export function Section({ title, reference, action, children, className = '' }) {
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

export function Metrics({ rows }) {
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

export function Budget({ spent, budget, t }) {
  const remaining = budget == null ? null : budget - spent;
  return (
    <div className={'rules-budget' + (remaining < 0 ? ' over' : '')}>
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

export function NumberBox({ value, onChange, min, max, label, step = 1, id, ...props }) {
  // Retain intermediate text like “1” while entering 10 into a minimum-2 field.
  const [editing, setEditing] = useState(null);
  return (
    <input
      {...props}
      id={id}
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
        onChange(e.target.value !== '' && e.target.validity.valid ? e.target.valueAsNumber : null);
      }}
      onBlur={() => setEditing(null)}
    />
  );
}

export function Stepper({ label, value, min = 0, max = 10, onChange, t }) {
  const n = value ?? 0;
  return (
    <div className="rules-stepper">
      <button
        type="button"
        disabled={n <= min}
        aria-label={t('Decrease', 'Riduci') + ' ' + label}
        onClick={() => onChange(Math.max(min, n - 1))}
      >
        −
      </button>
      <NumberBox label={label} value={value} min={min} max={max} onChange={onChange} />
      <button
        type="button"
        disabled={n >= max}
        aria-label={t('Increase', 'Aumenta') + ' ' + label}
        onClick={() => onChange(Math.max(min, Math.min(max, n + 1)))}
      >
        +
      </button>
    </div>
  );
}

export function Signal({ level }) {
  return (
    <span aria-hidden="true" className="rules-signal">
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} className={i < (level || 0) ? 'lit' : ''} />
      ))}
    </span>
  );
}
