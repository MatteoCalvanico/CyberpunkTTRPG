import type { RulesProps } from './RulesStep.tsx';
import type { BuilderProps, Character } from '../../model/types.ts';
import type { Ranks } from '../../model/rule-types.ts';
import React, { useState } from 'react';
import { skills } from '../../rules-data.ts';
import {
  careerIds,
  langIndex,
  points,
  purchasePoints,
  roleFor,
  skillLabel,
  suggestedCareer,
  techniques,
} from '../../rules.ts';
import { roleIcon } from '../../art/itemIcons.ts';
import { Budget, Section, Signal, Stepper } from './Controls.tsx';

function Specialties({ c, lang, t, update }: Pick<BuilderProps, 'c' | 'lang' | 't' | 'update'>) {
  if (c.role === 'techie')
    return (
      <div className="field-grid rules-specialties">
        {c.techChoices.map((id, i) => (
          <label className="field" key={i}>
            {t('Technical specialty', 'Specialità tecnica') + ' ' + (i + 1)}
            <select
              value={id}
              onChange={(e) =>
                update({
                  techChoices: c.techChoices.map((old, j) => (j === i ? e.target.value : old)),
                })
              }
            >
              {techniques.map((key) => (
                <option key={key} value={key} disabled={key !== id && c.techChoices.includes(key)}>
                  {skillLabel(key, c, lang)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    );
  if (c.role !== 'solo') return null;
  function setStyle(text: string) {
    const ranks = points(c);
    const old = careerIds(c).find((id) => id === 'martial' || id.startsWith('martial:'));
    const next = text.trim() ? 'martial:' + text.trim() : 'martial';
    const patch: Partial<Character> = { martialStyle: text };
    if (old && next !== old && Object.hasOwn(ranks, old)) {
      const updated = { ...ranks, [next]: ranks[old] };
      delete updated[old];
      patch.career = { ...c.career, [c.role]: updated };
    }
    update(patch);
  }
  return (
    <div className="rules-inline rules-specialties">
      <label className="field">
        {t('Combat discipline', 'Disciplina di combattimento')}
        <select
          value={c.soloStyle}
          onChange={(e) =>
            update({ soloStyle: e.target.value === 'martial' ? 'martial' : 'brawl' })
          }
        >
          <option value="brawl">{skillLabel('brawl', c, lang)}</option>
          <option value="martial">{skillLabel('martial', c, lang)}</option>
        </select>
      </label>
      {c.soloStyle === 'martial' && (
        <label className="field">
          {t('Martial art style', 'Stile marziale')}
          <input maxLength={80} value={c.martialStyle} onChange={(e) => setStyle(e.target.value)} />
        </label>
      )}
    </div>
  );
}

function Career({
  c,
  lang,
  t,
  update,
  notice,
  activeIds,
  spent,
}: RulesProps & { activeIds: string[]; spent: number }) {
  const role = roleFor(c),
    l = langIndex(lang),
    ranks = points(c);
  function setRanks(change: Ranks) {
    update({ career: { ...c.career, [c.role]: { ...ranks, ...change } } });
  }
  function suggest() {
    const next = suggestedCareer(c);
    if (next) setRanks(next);
    else
      notice?.(
        t(
          'Choose ten distinct career skills first.',
          'Prima scegli dieci abilità di carriera distinte.',
        ),
      );
  }
  if (!role) return null;
  return (
    <Section
      title={t('Career package', 'Pacchetto di carriera')}
      reference="pp. 43–44"
      className="rules-career"
      action={
        <button className="button secondary" type="button" onClick={suggest}>
          {t('Suggest ranks', 'Suggerisci livelli')}
        </button>
      }
    >
      <div className="rules-role-band">
        <img width="54" height="54" alt="" src={roleIcon(c.role)} />
        <div>
          <strong>{role.name[l]}</strong>
          <span>{role.special[l]}</span>
        </div>
      </div>
      <p className="rules-hint">
        {t(
          'Spend 40 points within this package. The special ability sets your pay grade.',
          'Distribuisci 40 punti nel pacchetto. Il livello dell’abilità speciale determina la paga.',
        )}
      </p>
      <Budget budget={40} spent={spent} t={t} />
      <Specialties c={c} lang={lang} t={t} update={update} />
      <ul className="rules-ranks">
        {activeIds.map((id) => {
          const label = skillLabel(id, c, lang),
            rank = ranks[id] ?? 0;
          const group = skills[id.split(':')[0]]?.stat || t('Role', 'Ruolo');
          return (
            <li key={id} className={id === 'special' ? 'featured' : ''}>
              <div>
                <small>{group}</small>
                <strong>{label}</strong>
                <Signal level={rank} />
              </div>
              <Stepper
                label={label}
                value={rank}
                min={id === 'special' ? 1 : 0}
                onChange={(n) => setRanks({ [id]: n })}
                t={t}
              />
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Pickup({
  c,
  lang,
  t,
  update,
  activeIds,
  spent,
  budget,
}: RulesProps & { activeIds: string[]; spent: number; budget: number }) {
  const [selected, setSelected] = useState(''),
    [specialty, setSpecialty] = useState('');
  const [error, setError] = useState('');
  const ids = Object.keys(skills).filter((id) => !activeIds.includes(id));
  ids.sort((a, b) => skillLabel(a, c, lang).localeCompare(skillLabel(b, c, lang), lang));
  const chosen = ids.includes(selected) ? selected : ids[0];
  const needsSpecialty = ['language', 'expert', 'martial'].includes(chosen);
  const picked = Object.keys(c.pickup || {});
  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = needsSpecialty ? chosen + ':' + specialty.trim() : chosen;
    if (activeIds.includes(id) || Object.hasOwn(c.pickup, id)) {
      setError(
        t(
          'Already assigned. Edit its rank in the list.',
          'Già assegnata. Modifica il livello nella lista.',
        ),
      );
      return;
    }
    setError('');
    setSpecialty('');
    update({ pickup: { ...c.pickup, [id]: 1 } });
  }
  function remove(key: string) {
    const next = { ...c.pickup };
    delete next[key];
    update({ pickup: next });
  }
  return (
    <Section title={t('Pickup skills', 'Abilità personali')} reference="pp. 45–46">
      <p className="rules-hint">
        {t(
          'Use INT + REF for skills outside your career. A specialty records the exact language, martial art or area of expertise.',
          'Spendi INT + REF in abilità esterne alla tua carriera. Per lingue, arti marziali e competenze specialistiche indica la disciplina.',
        )}
      </p>
      <Budget budget={budget} spent={spent} t={t} />
      <form className="rules-inline rules-pick" onSubmit={add}>
        <label className="field">
          {t('Choose a skill', 'Scegli un’abilità')}
          <select
            value={chosen}
            onChange={(e) => {
              setSelected(e.target.value);
              setSpecialty('');
              setError('');
            }}
          >
            {ids.map((id) => (
              <option key={id} value={id}>
                {skillLabel(id, c, lang)} · {skills[id].stat}
              </option>
            ))}
          </select>
        </label>
        {needsSpecialty && (
          <label className="field">
            {t('Specialty', 'Specializzazione')}
            <input
              required
              value={specialty}
              maxLength={80}
              pattern=".*\S.*"
              onChange={(e) => setSpecialty(e.target.value)}
            />
          </label>
        )}
        <button type="submit" className="button secondary">
          {t('Add skill', 'Aggiungi abilità')}
        </button>
        {error && <span role="alert">{error}</span>}
      </form>
      {picked.length > 0 && (
        <ul className="rules-ranks">
          {picked.map((id) => {
            const label = skillLabel(id, c, lang);
            return (
              <li key={id}>
                <div>
                  <small>
                    {activeIds.includes(id)
                      ? t('Now in career', 'Ora di carriera')
                      : skills[id.split(':')[0]]?.stat}
                  </small>
                  <strong>{label}</strong>
                  <Signal level={c.pickup[id]} />
                </div>
                <div className="rules-rank-tools">
                  <Stepper
                    label={label}
                    value={c.pickup[id]}
                    onChange={(n) => update({ pickup: { ...c.pickup, [id]: n } })}
                    t={t}
                  />
                  <button
                    type="button"
                    className="rules-link"
                    onClick={() => remove(id)}
                    aria-label={t('Remove', 'Rimuovi') + ' ' + label}
                  >
                    {t('Remove', 'Rimuovi')}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {Object.values(c.lifeEffects?.skills || {}).some(Boolean) && (
        <div className="rules-grants">
          <strong>{t('Granted by lifepath', 'Dal percorso di vita')}</strong>
          {Object.entries(c.lifeEffects.skills)
            .filter(([, n]) => n)
            .map(([id, n]) => (
              <span key={id}>
                {skillLabel(id, c, lang)} <b>+{n}</b>
              </span>
            ))}
        </div>
      )}
    </Section>
  );
}

export function SkillsDesk(props: RulesProps) {
  const { c, t } = props,
    role = roleFor(c);
  const activeIds = careerIds(c),
    ranks = points(c);
  const careerSpent = activeIds.reduce((total, id) => total + (ranks[id] || 0), 0);
  const pickupSpent = Object.values(c.pickup || {}).reduce<number>((a, b) => a + (b || 0), 0),
    budget = purchasePoints(c);
  const [tab, setTab] = useState(
    careerSpent === 40 && pickupSpent !== budget ? 'pickup' : 'career',
  );
  if (!role)
    return (
      <p className="tip">
        {t(
          'Choose a role first to open its career package.',
          'Scegli prima un ruolo per aprire il relativo pacchetto.',
        )}
      </p>
    );
  return (
    <div className="rules-layout">
      <div
        className="rules-pools"
        role="group"
        aria-label={t('Skill point pools', 'Riserve di punti abilità')}
      >
        <button type="button" aria-pressed={tab === 'career'} onClick={() => setTab('career')}>
          <strong>{t('Career', 'Carriera')}</strong>
          <span>{careerSpent} / 40</span>
        </button>
        <button type="button" aria-pressed={tab === 'pickup'} onClick={() => setTab('pickup')}>
          <strong>{t('Pickup', 'Personali')}</strong>
          <span>
            {pickupSpent} / {budget}
          </span>
        </button>
      </div>
      {tab === 'career' ? (
        <Career {...props} activeIds={activeIds} spent={careerSpent} />
      ) : (
        <Pickup {...props} activeIds={activeIds} spent={pickupSpent} budget={budget} />
      )}
    </div>
  );
}
