import type { BuilderProps, Translate } from '../../model/types.ts';
import type { RulesProps } from './RulesStep.tsx';
import type { StatId, StatMethod } from '../../model/rule-types.ts';
import React, { useState } from 'react';
import { stats } from '../../rules-data.ts';
import { assignFastDice, balancedStats, die, langIndex, statBudget, statIds } from '../../rules.ts';
import { Budget, NumberBox, Section, Signal, Stepper } from './Controls.tsx';

function DiceLine({ dice, label }: { dice: number[]; label: string }) {
  return (
    <div className="rules-dice" aria-label={label}>
      {dice.map((n, i) => (
        <span key={i}>{n}</span>
      ))}
    </div>
  );
}

function ManualDice({
  t,
  dice,
  onAssign,
}: {
  t: Translate;
  dice: number[];
  onAssign: BuilderProps['update'];
}) {
  const [text, setText] = useState(dice.join(' '));
  const [error, setError] = useState(false);
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const results = text
      .trim()
      .split(/[\s,;]+/)
      .map(Number);
    const assigned = assignFastDice(results);
    if (!assigned) {
      setError(true);
      return;
    }
    setError(false);
    onAssign(assigned);
  }
  return (
    <details className="rules-disclosure">
      <summary>{t('Use physical dice', 'Usa dadi fisici')}</summary>
      <form className="rules-inline" onSubmit={submit}>
        <label className="field">
          {t('Nine results, 3–10', 'Nove risultati, 3–10')}
          <input
            value={text}
            placeholder="3 7 6 9 10 5 4 8 6"
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button className="button secondary" type="submit">
          {t('Apply results', 'Applica risultati')}
        </button>
        {error && (
          <span role="alert">
            {t('Enter nine results from 3 to 10.', 'Inserisci nove risultati da 3 a 10.')}
          </span>
        )}
      </form>
    </details>
  );
}

export function StatsDesk({ c, lang, t, update, notice }: RulesProps) {
  const l = langIndex(lang),
    fast = c.statMethod === 'fast',
    cinematic = c.statMethod === 'cinematic';
  const [randomDice, setRandomDice] = useState<number[]>([]);
  const budget = statBudget(c),
    spent = statIds.reduce((total, id) => total + (c.stats[id] ?? 0), 0);
  const methods: [StatMethod, string][] = [
    ['random', t('Random', 'Casuale')],
    ['fast', t('Fast', 'Rapido')],
    ['cinematic', t('Cinematic', 'Cinematografico')],
  ];
  function changeMethod(method: StatMethod) {
    const pool = method === 'cinematic' && !((c.statPool ?? 0) >= 18) ? 50 : c.statPool;
    update({ statMethod: method, statPool: pool });
  }
  function roll() {
    if (fast) {
      const dice = Array.from({ length: 9 }, () => {
        let n = die(10);
        while (n <= 2) n = die(10);
        return n;
      });
      const assignment = assignFastDice(dice);
      if (assignment) update(assignment);
    } else {
      const dice = Array.from({ length: 9 }, () => die(10));
      setRandomDice(dice);
      update({ statPool: dice.reduce((a, b) => a + b, 0) });
    }
  }
  function spread() {
    const next = balancedStats(c.statPool);
    if (next) update({ stats: next });
    else notice?.(t('Set a budget from 18 to 90 first.', 'Prima imposta un totale da 18 a 90.'));
  }
  function swap(id: StatId, other: string) {
    const target = statIds.find((key) => key === other);
    if (target) update({ stats: { ...c.stats, [id]: c.stats[target], [target]: c.stats[id] } });
  }
  const visibleDice = fast
    ? c.statDice
    : !cinematic && randomDice.reduce((a, b) => a + b, 0) === budget
      ? randomDice
      : [];
  return (
    <div className="rules-layout">
      <Section title={t('Generation method', 'Metodo di generazione')} reference="p. 25">
        <div
          className="rules-modes"
          role="group"
          aria-label={t('Generation method', 'Metodo di generazione')}
        >
          {methods.map(([id, label]) => (
            <button
              type="button"
              key={id}
              aria-pressed={c.statMethod === id}
              onClick={() => changeMethod(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="rules-hint">
          {fast
            ? t(
                'Roll nine D10, rerolling 1s and 2s. Swap their positions below.',
                'Tira nove D10, ritirando 1 e 2. Scambia i risultati nel pannello qui sotto.',
              )
            : cinematic
              ? t(
                  'Enter the referee’s point budget. Core benchmarks span 50 to 80 points.',
                  'Inserisci il totale stabilito dall’arbitro. Il manuale propone da 50 a 80 punti.',
                )
              : t(
                  'Roll 9D10 for your point budget or enter a total from your own dice.',
                  'Tira 9D10 per ottenere i punti disponibili o inserisci il totale dei tuoi dadi.',
                )}
        </p>
        <div className="rules-inline">
          {!fast && (
            <label className="field">
              {t('Point budget', 'Punti disponibili')}
              <NumberBox
                label={t('Point budget', 'Punti disponibili')}
                value={c.statPool}
                min={cinematic ? 18 : 9}
                max={90}
                onChange={(n) => {
                  setRandomDice([]);
                  update({ statPool: n });
                }}
              />
            </label>
          )}
          {!cinematic && (
            <button className="button secondary" type="button" onClick={roll}>
              {t('Roll 9D10', 'Tira 9D10')}
            </button>
          )}
          {visibleDice.length > 0 && (
            <DiceLine dice={visibleDice} label={t('Rolled results', 'Risultati dei dadi')} />
          )}
        </div>
        {fast && <ManualDice t={t} dice={c.statDice} onAssign={update} />}
      </Section>
      <Section
        title={t('Attribute console', 'Consolle caratteristiche')}
        reference="pp. 26–29"
        action={
          !fast && (
            <button
              type="button"
              className="button secondary"
              onClick={spread}
              disabled={!((budget ?? 0) >= 18 && (budget ?? 0) <= 90)}
            >
              {t('Distribute evenly', 'Distribuisci equamente')}
            </button>
          )
        }
      >
        <Budget spent={spent} budget={budget} t={t} />
        <div className="rules-channels">
          {statIds.map((id) => {
            const score = c.stats[id],
              label = stats[id][l];
            return (
              <article className="rules-channel" key={id}>
                <div className="rules-channel-cap">
                  <strong>{id}</strong>
                  <span>{label}</span>
                </div>
                <Signal level={score} />
                {fast ? (
                  <label className="rules-swap">
                    <b>{score ?? '—'}</b>
                    <select
                      aria-label={t('Swap', 'Scambia') + ' ' + id}
                      value=""
                      onChange={(e) => swap(id, e.target.value)}
                      disabled={c.statDice.length !== 9}
                    >
                      <option value="">{t('Swap with…', 'Scambia con…')}</option>
                      {statIds
                        .filter((other) => other !== id)
                        .map((other) => (
                          <option key={other} value={other}>
                            {other} · {c.stats[other]}
                          </option>
                        ))}
                    </select>
                  </label>
                ) : (
                  <Stepper
                    label={label}
                    value={score}
                    min={2}
                    onChange={(n) => update({ stats: { ...c.stats, [id]: n } })}
                    t={t}
                  />
                )}
              </article>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
