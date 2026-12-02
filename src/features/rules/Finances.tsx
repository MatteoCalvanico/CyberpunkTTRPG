import type { RulesProps } from './RulesStep.tsx';
import { amt, die, finances, langIndex, sponsors } from '../../rules.ts';
import { Metrics, NumberBox, Section } from './Controls.tsx';

export function Finances({ c, lang, t, update }: RulesProps) {
  const f = finances(c),
    l = langIndex(lang),
    money = (n: number) => amt(n, lang) + ' eb';
  return (
    <div className="rules-layout">
      <Section title={t('Employment & pay', 'Lavoro e paga')} reference="pp. 58–59">
        <div className="market-pay-rate">
          <span>{t('Monthly pay', 'Paga mensile')}</span>
          <strong>{money(f.perMonth)}</strong>
        </div>
        <p className="rules-hint">
          {t(
            'Your role and special ability set your monthly pay. Roll once for months paid and once for current employment.',
            'Il ruolo e l’abilità speciale fissano la paga mensile. Tira un dado per i mesi pagati e uno per la situazione lavorativa.',
          )}
        </p>
        <div className="rules-inline">
          <label className="field">
            {t('Months paid · D6', 'Mesi pagati · D6')}
            <NumberBox
              label={t('Months paid D6', 'Mesi pagati D6')}
              min={1}
              max={6}
              value={c.payday}
              onChange={(n) => update({ payday: n })}
            />
          </label>
          <label className="field">
            {t('Employment · D6', 'Occupazione · D6')}
            <NumberBox
              label={t('Employment D6', 'Occupazione D6')}
              min={1}
              max={6}
              value={c.jobRoll}
              onChange={(n) => update({ jobRoll: n })}
            />
          </label>
          <button
            className="button secondary"
            type="button"
            onClick={() => update({ payday: die(6), jobRoll: die(6) })}
          >
            {t('Roll both dice', 'Tira entrambi i dadi')}
          </button>
        </div>
        <p className="rules-hint">
          {t(
            'Months = D6 ÷ 3, rounded down, minimum 1 (p. 25). A 5 or 6 on the second roll means the job just ended.',
            'Mesi = D6 ÷ 3, arrotondato per difetto, minimo 1 (p. 25). Con 5 o 6 sul secondo tiro hai appena perso il lavoro.',
          )}
        </p>
        <Metrics
          rows={[
            [t('Months paid', 'Mesi pagati'), f.months || '—'],
            [
              t('Employment', 'Occupazione'),
              !c.jobRoll
                ? '—'
                : c.jobRoll > 4
                  ? t('Unemployed', 'Disoccupato')
                  : t('Employed', 'Occupato'),
            ],
            [t('Starting funds', 'Fondi iniziali'), money(f.starting)],
            [t('Lifepath', 'Percorso di vita'), money(f.adjustment)],
            [t('Cash remaining', 'Saldo residuo'), f.months ? money(f.balance) : '—'],
          ]}
        />
      </Section>
      <Section title={t('Employer-funded cyberware', 'Cyberware finanziato')} reference="pp. 93–94">
        <p className="rules-hint">
          {t(
            'With the referee, choose an employer if you want to exchange long-term service for up to 10,000 eb in installed cyberware. The referee controls the consequences.',
            'Con l’arbitro, puoi scegliere un datore di lavoro e vincolarti al suo servizio per ottenere fino a 10.000 eb in cyberware installato. Le conseguenze spettano all’arbitro.',
          )}
        </p>
        <div className="field-grid">
          <label className="field">
            {t('Employer', 'Datore di lavoro')}
            <select value={c.sponsor || ''} onChange={(e) => update({ sponsor: e.target.value })}>
              <option value="">{t('Independent', 'Indipendente')}</option>
              {Object.entries(sponsors).map(([id, label]) => (
                <option key={id} value={id}>
                  {label[l]}
                </option>
              ))}
            </select>
          </label>
          {c.sponsor && (
            <label className="field">
              {t('Terms known to the character', 'Condizioni note al personaggio')}
              <input
                value={c.sponsorTerms || ''}
                maxLength={1000}
                onChange={(e) => update({ sponsorTerms: e.target.value })}
              />
            </label>
          )}
        </div>
        {f.allowance > 0 && (
          <Metrics
            rows={[
              [t('Cyberware paid by employer', 'Impianti coperti'), money(f.covered)],
              [
                t('Cyberware credit left', 'Credito impianti residuo'),
                money(f.allowance - f.covered),
              ],
            ]}
          />
        )}
      </Section>
    </div>
  );
}
