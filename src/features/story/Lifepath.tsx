import { HintButton } from '../../components/ControlHint.tsx';
import { unavailable } from '../../components/unavailable.ts';
import type { FormEvent, ReactNode } from 'react';
import type { Character, Lang, Translate } from '../../model/types.ts';
import type {
  LifeEvent,
  LifeStory,
  ProfileSection,
  StoryProfile,
  StoryScreenProps,
  StorySibling,
} from '../../model/story-types.ts';

type ChapterProps = {
  c: Character;
  lang: Lang;
  t: Translate;
  updateStory: (patch: Partial<LifeStory>) => void;
};
type YearProps = { year: number; onYear: (year: number) => void; t: Translate };
import { useState } from 'react';
import { languageName } from '../../story-data.ts';
import { skills } from '../../rules-data.ts';
import {
  sections,
  styleKeys,
  driveKeys,
  siblingsKeys,
  local,
  list,
  story,
  normalizeLifeNav,
  completeProfile,
  trouble,
  completeEvent,
  familyKeys,
  siblingsCount,
  eventKeys,
  validEvent,
  eventBenefit,
  isLoss,
  teacher,
  trainingOptions,
  currentEvents,
  languages,
  allowedAge,
  result,
} from '../../story.ts';
import { OriginsMap } from './OriginsMap.tsx';
import { Field, TableChoice, Action } from './fields.tsx';

function ChapterHeader({
  title,
  page,
  t,
  action,
}: {
  title: string;
  page: string;
  t: Translate;
  action: ReactNode;
}) {
  return (
    <div className="story-chapter-head">
      <div>
        <small>
          {t('Core book', 'Manuale base')} · {page}
        </small>
        <h3>{title}</h3>
      </div>
      {action}
    </div>
  );
}

function ProfileChapter({
  c,
  lang,
  t,
  section,
  updateStory,
}: ChapterProps & { section: ProfileSection }) {
  const s = story(c),
    p = s.profile;
  const setProfile = (p: StoryProfile) => updateStory({ profile: p });
  const keys =
    section === 'family'
      ? familyKeys(p)
      : section === 'drive'
        ? driveKeys
        : styleKeys.filter((k) => k !== 'origin');
  const siblingCount = siblingsCount(p);
  function setSibling(i: number, patch: StorySibling) {
    updateStory({ siblings: { ...s.siblings, [i]: { ...list(s.siblings[i]), ...patch } } });
  }
  return (
    <section className="story-box">
      <ChapterHeader
        t={t}
        page={'p. ' + { style: 34, family: 35, drive: 36 }[section]}
        title={local(sections.find((row) => row[0] === section)?.slice(1), lang)}
        action={
          <Action
            id="fill-section"
            {...unavailable(
              !trouble(s, section) &&
                t(
                  'All choices in this section have been recorded.',
                  'Hai già registrato tutte le scelte di questa sezione.',
                ),
            )}
            onClick={() => updateStory(completeProfile(s, section))}
          >
            {t('Roll missing choices', 'Tira le scelte mancanti')}
          </Action>
        }
      />
      {section === 'style' && <OriginsMap profile={p} lang={lang} t={t} onChange={setProfile} />}
      {section === 'family' && (
        <dl className="family-index">
          <div>
            <dt>{t('Family file', 'Fascicolo familiare')}</dt>
            <dd>{result('family', p.family, lang) || c.handle || '—'}</dd>
          </div>
          <div>
            <dt>{t('Family status', 'Stato della famiglia')}</dt>
            <dd>{result('status', p.status, lang) || '—'}</dd>
          </div>
          <div>
            <dt>{t('Siblings on file', 'Fratelli e sorelle')}</dt>
            <dd>{p.siblingCount ? siblingCount : '—'}</dd>
          </div>
        </dl>
      )}
      <div className="story-fields">
        {section === 'style' && (p.origin ?? 0) > 0 && (
          <Field label={t('Native language (+8)', 'Lingua madre (+8)')} id="story-language">
            <select
              id="story-language"
              value={p.language || ''}
              onChange={(e) => setProfile({ ...p, language: e.target.value })}
            >
              <option value="">{t('Choose…', 'Scegli…')}</option>
              {languages(p.origin, p.language).map((name) => (
                <option key={name} value={name}>
                  {languageName(name, lang)}
                  {['Malay', 'Sundanese'].includes(name) ? ' (v1)' : ''}
                </option>
              ))}
            </select>
            <small>{t('Streetslang is also known.', 'Conosci anche lo Streetslang.')}</small>
          </Field>
        )}
        {keys.map((key) => (
          <TableChoice
            key={key}
            table={key}
            value={p[key]}
            lang={lang}
            t={t}
            onChange={(n) => setProfile({ ...p, [key]: n })}
          />
        ))}
      </div>
      {section === 'family' &&
        Array.from({ length: siblingCount }, (_, i) => {
          const index = i + 1,
            sib = list(s.siblings[index]);
          return (
            <fieldset key={index} className="story-relative">
              <legend>
                {t('Sibling', 'Familiare')} {index}
              </legend>
              <div className="story-fields">
                {siblingsKeys.map((k) => (
                  <TableChoice
                    key={k}
                    table={k}
                    value={sib[k]}
                    scope="sibling"
                    index={index}
                    lang={lang}
                    t={t}
                    onChange={(n) => setSibling(index, { [k]: n })}
                  />
                ))}
                <Field
                  label={t('Name (optional)', 'Nome (facoltativo)')}
                  id={'sibling-name-' + index}
                >
                  <input
                    id={'sibling-name-' + index}
                    type="text"
                    value={sib.name || ''}
                    onChange={(e) => setSibling(index, { name: e.target.value })}
                  />
                </Field>
              </div>
            </fieldset>
          );
        })}
    </section>
  );
}

function Training({
  e,
  t,
  lang,
  patch,
}: {
  e: LifeEvent;
  t: Translate;
  lang: Lang;
  patch: (fields: LifeEvent) => void;
}) {
  const ids = trainingOptions(e.win);
  const specificity = ['martial', 'expert', 'language'].includes(e.training ?? '');
  return (
    <>
      <Field label={t('Skill learned', 'Abilità appresa')} id="story-training">
        <select
          id="story-training"
          value={e.training || ''}
          onChange={(ev) => patch({ training: ev.target.value, subject: '' })}
        >
          <option value="">{t('Choose…', 'Scegli…')}</option>
          {ids.map((id) => (
            <option key={id} value={id}>
              {local(skills[id].label, lang)}
            </option>
          ))}
        </select>
      </Field>
      {specificity && (
        <Field
          label={t('Style, language or specialty', 'Stile, lingua o specialità')}
          id="story-subject"
        >
          <input
            id="story-subject"
            type="text"
            value={e.subject || ''}
            onChange={(ev) => patch({ subject: ev.target.value })}
          />
        </Field>
      )}
      <p className="story-wide">
        {t(
          'Adds +1 to a known skill, or starts a new one at +2.',
          'Aggiunge +1 a un’abilità conosciuta o introduce una nuova abilità a +2.',
        )}
      </p>
    </>
  );
}

function YearJump({ year, age, t, onYear }: YearProps & { age: number }) {
  const [draft, setDraft] = useState(String(year));
  const valid = Number.isSafeInteger(Number(draft)) && Number(draft) >= 17 && Number(draft) <= age;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const n = Number(draft);
    if (Number.isSafeInteger(n) && n >= 17 && n <= age) onYear(n);
  }
  return (
    <form className="year-jump" onSubmit={submit}>
      <label htmlFor="story-year">{t('Go to age', 'Vai all’età')}</label>
      <input
        id="story-year"
        type="number"
        min="17"
        max={age}
        value={draft}
        required
        onChange={(e) => setDraft(e.target.value)}
      />
      <HintButton
        type="submit"
        className="story-action"
        {...unavailable(
          !valid &&
            t(`Enter a whole age from 17 to ${age}.`, `Inserisci un’età intera da 17 a ${age}.`),
        )}
      >
        {t('Go', 'Vai')}
      </HintButton>
    </form>
  );
}

function TimelineStrip({
  age,
  s,
  year,
  lang,
  t,
  onYear,
}: YearProps & { age: number; s: LifeStory; lang: Lang }) {
  const span = Math.min(age - 16, 7);
  const start = Math.max(17, Math.min(year - Math.floor(span / 2), age - span + 1));
  return (
    <div className="year-console">
      <div className="story-bar">
        <b>{t('Timeline', 'Cronologia')}</b>
        {age > 23 && <YearJump key={year} year={year} age={age} t={t} onYear={onYear} />}
      </div>
      <div className="year-strip">
        <Action
          id="prev-year"
          aria-label={t('Previous year', 'Anno precedente')}
          {...unavailable(
            year <= 17 &&
              t(
                'The first life event is at age 17.',
                'Il primo evento di vita si registra a 17 anni.',
              ),
          )}
          onClick={() => onYear(year - 1)}
        >
          ‹
        </Action>
        {Array.from({ length: span }, (_, i) => {
          const n = start + i,
            event = list(s.events[n]),
            title = result('kind', event.kind, lang);
          return (
            <button
              type="button"
              className={'year-stop' + (validEvent(event) ? ' is-recorded' : '')}
              key={n}
              aria-label={t('Age ', 'Età ') + n + (title ? ' · ' + title : '')}
              aria-pressed={year === n}
              onClick={() => onYear(n)}
            >
              <span aria-hidden="true" />
              <strong>{n}</strong>
            </button>
          );
        })}
        <Action
          id="next-year"
          aria-label={t('Next year', 'Anno seguente')}
          {...unavailable(
            year >= age &&
              t('This is the character’s current age.', 'Questa è l’età attuale del personaggio.'),
          )}
          onClick={() => onYear(year + 1)}
        >
          ›
        </Action>
      </div>
    </div>
  );
}

function EventsChapter({ c, lang, t, year, onYear, updateStory }: ChapterProps & YearProps) {
  const s = story(c),
    age = c.age,
    valid = allowedAge(age),
    count = valid ? age - 16 : 0;
  const completed = currentEvents(c).filter(([, e]) => validEvent(e)).length;
  const e = list(s.events[year]);
  const patch = (fields: LifeEvent) =>
    updateStory({ events: { ...s.events, [year]: { ...e, ...fields } } });
  function fillYears() {
    const events = { ...s.events };
    // Keep a single interaction bounded even if the player enters an extraordinary age.
    let filled = 0;
    for (let n = 17; age !== null && n <= age && filled < 50; n++) {
      const prior = list(events[n]);
      if (validEvent(prior)) continue;
      events[n] = completeEvent(prior);
      filled++;
    }
    updateStory({ events });
  }
  const benefit = eventBenefit(e, t);
  return (
    <section className="story-box">
      <ChapterHeader
        t={t}
        page="pp. 36–39"
        title={t('Life events', 'Eventi di vita')}
        action={
          completed < count && (
            <Action id="fill-years" onClick={fillYears}>
              {t('Roll missing years', 'Tira gli anni mancanti')}
            </Action>
          )
        }
      />
      {!valid ? (
        <p>
          {t(
            'Set your age in Identity to unlock your timeline.',
            'Indica l’età nella tappa Identità per aprire la cronologia.',
          )}
        </p>
      ) : !count ? (
        <p>
          {t(
            'At 16 your timeline is ready. Your first annual event comes at 17.',
            'A 16 anni la cronologia è già completa. Il primo evento annuale arriva a 17 anni.',
          )}
        </p>
      ) : (
        <>
          <TimelineStrip age={age} s={s} year={year} lang={lang} t={t} onYear={onYear} />
          <div className="event-heading">
            <div>
              <h4>
                {t('Age', 'Età')} {year}
              </h4>
              <small>
                {completed} / {count} {t('years recorded', 'anni registrati')}
              </small>
            </div>
            <Action
              id="fill-year"
              {...unavailable(
                validEvent(e) &&
                  t(
                    'All choices for this year have been recorded.',
                    'Hai già registrato tutte le scelte di questo anno.',
                  ),
              )}
              onClick={() => patch(completeEvent(e))}
            >
              {t('Roll this year’s missing choices', 'Tira le scelte mancanti dell’anno')}
            </Action>
          </div>
          <div className="story-fields">
            {eventKeys(e).map((k) => (
              <TableChoice
                key={k}
                table={k}
                value={e[k]}
                scope="event"
                lang={lang}
                t={t}
                onChange={(n) => patch({ [k]: n })}
              />
            ))}
            {teacher(e) && <Training e={e} t={t} lang={lang} patch={patch} />}
            {isLoss(e, 1) && (
              <label className="story-check">
                <input
                  id="story-debt"
                  type="checkbox"
                  checked={e.debt === true}
                  onChange={(ev) => patch({ debt: ev.target.checked })}
                />
                {t('Record as debt and defer payment', 'Registra il debito e rinvia il pagamento')}
              </label>
            )}
            {(e.kind === 2 || e.kind === 3) && (
              <Field
                label={t('Their name (optional)', 'Il suo nome (facoltativo)')}
                id="story-person-name"
              >
                <input
                  id="story-person-name"
                  value={e.name || ''}
                  onChange={(ev) => patch({ name: ev.target.value })}
                />
              </Field>
            )}
            <Field
              label={t('Personal detail (optional)', 'Dettaglio personale (facoltativo)')}
              id="story-event-note"
            >
              <input
                id="story-event-note"
                value={e.note || ''}
                onChange={(ev) => patch({ note: ev.target.value })}
              />
            </Field>
          </div>
          {benefit && <p className="event-impact">{benefit}</p>}
        </>
      )}
    </section>
  );
}

export function Lifepath({
  c,
  lang,
  t,
  update,
  lifeNav,
  setLifeNav,
}: Omit<StoryScreenProps, 'step'>) {
  const s = story(c),
    { section, year } = normalizeLifeNav(c, lifeNav);
  const updateStory = (patch: Partial<LifeStory>) => update({ story: { ...s, ...patch } });
  return (
    <div className="lifepath-workspace">
      <nav
        className="story-tabs"
        aria-label={t('Lifepath sections', 'Sezioni del percorso di vita')}
      >
        {sections.map(([key, en, it]) => (
          <button
            type="button"
            key={key}
            id={'story-section-' + key}
            data-section={key}
            aria-pressed={section === key}
            onClick={() => setLifeNav({ section: key, year })}
          >
            {t(en, it)}
          </button>
        ))}
      </nav>
      {section === 'years' ? (
        <EventsChapter
          c={c}
          lang={lang}
          t={t}
          year={year}
          onYear={(n) => setLifeNav({ section, year: n })}
          updateStory={updateStory}
        />
      ) : (
        <ProfileChapter c={c} lang={lang} t={t} section={section} updateStory={updateStory} />
      )}
      <details className="story-extra">
        <summary>
          {t('Additional backstory (optional)', 'Altri dettagli del passato (facoltativi)')}
        </summary>
        <Field label={t('Notes for your referee', 'Note per l’arbitro')} id="story-notes">
          <textarea
            id="story-notes"
            rows={3}
            value={s.notes || ''}
            onChange={(e) => updateStory({ notes: e.target.value })}
          />
        </Field>
      </details>
    </div>
  );
}
