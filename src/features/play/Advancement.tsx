import { HintButton } from '../../components/ControlHint.tsx';
import { advancementBlock } from '../../play/advance-controls.ts';
import { unavailable } from '../../components/unavailable.ts';
import { useRef, useState, type FormEvent } from 'react';
import { skills } from '../../rules-data.ts';
import { skillLabel, skillTotals } from '../../rules.ts';
import { languageName } from '../../story-data.ts';
import type { BuilderProps, Character, Lang, Translate } from '../../model/types.ts';
import {
  advancementFor,
  applyAdvancement,
  availableFor,
  canonicalLanguage,
  difficulty,
  getPlaySkills,
  languageNames,
  martialNames,
  maximumRank,
  skillKey,
  teacherLimit,
  trainingPrice,
  validTrackKey,
  type AdvanceError,
  type AwardSource,
} from '../../play/advancement.ts';
import './advancement.css';

type Props = Pick<BuilderProps, 'c' | 'lang' | 't' | 'update'> & { readOnly?: boolean };
type Action = Parameters<typeof applyAdvancement>[1];
type Send = (action: Action) => Promise<void>;
function label(key: string, c: Character, lang: Lang) {
  return skillLabel(key.startsWith('special:') ? 'special' : key, c, lang);
}
function message(code: AdvanceError, t: Translate) {
  const messages: Record<AdvanceError, [string, string]> = {
    amount: ['Enter a valid whole number.', 'Inserisci un numero intero valido.'],
    skill: [
      'Choose a skill and its specialty.',
      'Scegli un’abilità e la relativa specializzazione.',
    ],
    cap: [
      'This source cannot raise the skill further.',
      'Questa fonte non permette ulteriori aumenti.',
    ],
    teacher: [
      'The instructor cannot teach the next rank.',
      'L’insegnante non può trasmettere il grado successivo.',
    ],
    credit: ['There are not enough eligible points.', 'I punti utilizzabili sono insufficienti.'],
    cost: ['Set the cost with the referee.', 'Concorda il costo con l’arbitro.'],
    prerequisite: [
      'A prerequisite is missing. Physics needs Mathematics +4; Pharmaceuticals needs Chemistry +4.',
      'Manca un prerequisito. Fisica richiede Matematica +4; Farmacologia richiede Chimica +4.',
    ],
  };
  return t(...messages[code]);
}
const numeric = (s: string) => (s.trim() === '' ? NaN : Number(s));
type Row = { key: string; name: string; rank: number; gain: number; total: number };
function Register({ rows, t }: { rows: Row[]; t: Translate }) {
  return (
    <section className="adv-register">
      <h3>{t('Skill register', 'Registro abilità')}</h3>
      {rows.length ? (
        <div className="adv-table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{t('Skill', 'Abilità')}</th>
                <th scope="col">{t('Current', 'Grado')}</th>
                <th scope="col">{t('Gained', 'Aumenti')}</th>
                <th scope="col">{t('Saved IP', 'PI accumulati')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row">{row.name}</th>
                  <td>+{row.rank}</td>
                  <td>{row.gain ? '+' + row.gain : '—'}</td>
                  <td>{row.total || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>{t('No skills recorded yet.', 'Nessuna abilità registrata.')}</p>
      )}
    </section>
  );
}
function Reserve({
  c,
  general,
  t,
  send,
  busy,
}: {
  c: Character;
  general: number;
  t: Translate;
  send: Send;
  busy: boolean;
}) {
  const [amount, setAmount] = useState('1'),
    [mode, setMode] = useState('grant');
  const action: Action =
    mode === 'grant'
      ? { kind: 'reserve', amount: numeric(amount) }
      : { kind: 'correctGeneral', balance: numeric(amount) };
  const reason = advancementBlock(c, action, t, busy);
  return (
    <details className="adv-disclosure">
      <summary>
        {t('General IP · referee award', 'PI generali · assegnazione dell’arbitro')}{' '}
        <b>{general}</b>
      </summary>
      <p>
        {t(
          'Use this reserve when your referee grants unassigned points. Experience from using a skill belongs to that skill (p. 54).',
          'Usa questa riserva quando l’arbitro concede punti non assegnati. L’esperienza maturata usando un’abilità spetta a quella abilità (p. 54).',
        )}
      </p>
      <form
        className="adv-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!reason) void send(action);
        }}
      >
        <label>
          {t('Operation', 'Operazione')}
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setAmount(e.target.value === 'grant' ? '1' : String(general));
            }}
          >
            <option value="grant">{t('Bank a new award', 'Accantona un’assegnazione')}</option>
            <option value="correct">{t('Correct balance', 'Correggi saldo')}</option>
          </select>
        </label>
        <label>
          {mode === 'grant'
            ? t('Points awarded', 'Punti assegnati')
            : t('Correct balance', 'Saldo corretto')}
          <input
            type="number"
            step="1"
            min={mode === 'grant' ? 1 : 0}
            value={amount}
            required
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <HintButton className="button secondary" {...unavailable(reason)}>
          {t('Record', 'Registra')}
        </HintButton>
      </form>
    </details>
  );
}
function sourceLabel(source: AwardSource, t: Translate) {
  const names: Record<AwardSource, [string, string]> = {
    experience: ['Direct experience', 'Esperienza diretta'],
    study: ['Study & practice', 'Studio e pratica'],
    teacher: ['Instruction', 'Lezioni'],
    general: ['From general reserve', 'Dalla riserva generale'],
  };
  return t(...names[source]);
}
function Training({
  c,
  k,
  t,
  lang,
  send,
  busy,
}: {
  c: Character;
  k: string;
  t: Translate;
  lang: Lang;
  send: Send;
  busy: boolean;
}) {
  const current = getPlaySkills(c),
    base = skillTotals(c),
    id = k.startsWith('special:') ? 'special' : k;
  const level = current[id] ?? 0,
    track = advancementFor(c).tracks[k],
    saved = availableFor(track, level + 1);
  const weight = difficulty(k),
    { cost: standardCost, related } = trainingPrice(k, current);
  const [selectedSource, setSource] = useState<AwardSource | null>(null),
    [amount, setAmount] = useState('1');
  const source = selectedSource ?? (advancementFor(c).general > 0 ? 'general' : 'experience');
  const [subject, setSubject] = useState(''),
    [teaching, setTeaching] = useState('');
  const [manualCost, setManualCost] = useState(''),
    [override, setOverride] = useState(false);
  const [rankDraft, setAdjustRank] = useState<string | null>(null),
    [adjustCap, setAdjustCap] = useState('10');
  const [creditDraft, setAdjustCredit] = useState<string | null>(null);
  const adjustRank = rankDraft ?? String(track?.gained ?? 0),
    adjustCredit = creditDraft ?? String(track?.credit[adjustCap] ?? 0);
  const price = override ? numeric(manualCost) : standardCost;
  const target = level + 1,
    creditLimit =
      source === 'teacher'
        ? teacherLimit(numeric(subject), numeric(teaching))
        : source === 'study'
          ? 2
          : 10;
  const awardAction: Action = {
    kind: 'award',
    key: k,
    source,
    amount: numeric(amount),
    teacherRank: numeric(subject),
    teaching: numeric(teaching),
  };
  const raiseAction: Action = {
    kind: 'raise',
    key: k,
    ...(override ? { refereeCost: numeric(manualCost) } : {}),
  };
  const correctAction: Action = {
    kind: 'correctSkill',
    key: k,
    gained: numeric(adjustRank),
    cap: numeric(adjustCap),
    balance: numeric(adjustCredit),
  };
  const awardReason = advancementBlock(c, awardAction, t, busy);
  const raiseReason = advancementBlock(c, raiseAction, t, busy);
  const correctReason = advancementBlock(c, correctAction, t, busy);
  function award(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!awardReason) void send(awardAction);
  }
  return (
    <section className="adv-desk">
      <header>
        <div>
          <h3>{label(k, c, lang)}</h3>
          <span>
            {t('Current rank', 'Grado attuale')} <b>+{level}</b>
          </span>
        </div>
        <small>{t('Core book', 'Manuale base')} · pp. 42, 46–54</small>
      </header>
      {level < maximumRank ? (
        <>
          <div className="adv-target">
            <div>
              <b>+{target}</b>
              <span>{t('Next rank', 'Prossimo grado')}</span>
            </div>
            <div>
              <strong>
                {saved} / {price !== null && Number.isSafeInteger(price) && price > 0 ? price : '—'}{' '}
                {t('IP', 'PI')}
              </strong>
              <span>
                {level === 0
                  ? t('First rank · base 10 IP', 'Primo grado · base 10 PI')
                  : weight === null
                    ? t('Difficulty set by the referee', 'Difficoltà concordata con l’arbitro')
                    : t('Standard cost', 'Costo standard') + ' · ' + level + ' × 10 × ' + weight}
              </span>
            </div>
          </div>
          {k.startsWith('language:') && (
            <p>
              {related
                ? t(
                    `Your knowledge of ${languageName(related, 'en')} reduces this increase by 1 IP (p. 49).`,
                    `La tua conoscenza di ${languageName(related, 'it')} riduce il costo di 1 PI (p. 49).`,
                  )
                : t(
                    'Knowing another language in the same family reduces the cost by 1 IP (p. 49). For other relationships, agree a cost with the referee.',
                    'Conoscere un’altra lingua dello stesso gruppo riduce il costo di 1 PI (p. 49). Per altre affinità, concorda il costo con l’arbitro.',
                  )}
            </p>
          )}
          <form className="adv-form" onSubmit={award}>
            <label>
              {t('Source of points', 'Fonte dei punti')}
              <select value={source} onChange={(e) => setSource(e.target.value as AwardSource)}>
                {(['experience', 'study', 'teacher', 'general'] as const).map((s) => (
                  <option
                    key={s}
                    value={s}
                    {...unavailable(
                      s === 'study' && level >= 2
                        ? t('Study teaches through +2.', 'Lo studio permette di raggiungere +2.')
                        : s === 'general' && !advancementFor(c).general
                          ? t('The general reserve is empty.', 'La riserva generale è vuota.')
                          : undefined,
                    )}
                  >
                    {sourceLabel(s, t)}
                    {s === 'study' && level >= 2 && t(' · maximum +2', ' · massimo +2')}
                    {s === 'general' && !advancementFor(c).general && t(' · empty', ' · vuota')}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Points', 'Punti')}
              <input
                type="number"
                step="1"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            {source === 'teacher' && (
              <>
                <label>
                  {t('Instructor’s skill', 'Abilità dell’insegnante')}
                  <input
                    type="number"
                    step="1"
                    min="1"
                    max="10"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </label>
                <label>
                  {t('Instructor’s Teaching', 'Insegnare dell’insegnante')}
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="1"
                    required
                    value={teaching}
                    onChange={(e) => setTeaching(e.target.value)}
                  />
                </label>
              </>
            )}
            <HintButton className="button secondary" {...unavailable(awardReason)}>
              {source === 'general'
                ? t('Allocate points', 'Assegna punti')
                : t('Record points', 'Registra punti')}
            </HintButton>
          </form>
          <p>
            {source === 'experience'
              ? t(
                  'The referee awards points for successful use of this skill. A first award can go toward learning it (pp. 53–54).',
                  'L’arbitro assegna punti per un uso riuscito dell’abilità. La prima assegnazione può servire ad apprenderla (pp. 53–54).',
                )
              : source === 'study'
                ? t(
                    'Study usually earns 1 IP per day and can teach ranks +1 and +2.',
                    'Lo studio dà di solito 1 PI al giorno e consente di raggiungere i gradi +1 e +2.',
                  )
                : source === 'teacher'
                  ? t(
                      'Usually 1–5 IP per lesson. Highest rank this instructor can teach',
                      'Di solito 1–5 PI per lezione. Grado massimo trasmissibile',
                    ) +
                    ' · +' +
                    creditLimit
                  : t('Unassigned points remaining', 'Punti ancora da assegnare') +
                    ' · ' +
                    advancementFor(c).general}
          </p>
          <div className="adv-spend">
            <HintButton
              type="button"
              className="button primary"
              {...unavailable(raiseReason)}
              onClick={() => void send(raiseAction)}
            >
              {t('Raise to', 'Passa a')} +{target}
            </HintButton>
            {(level > 0 || k.startsWith('language:')) && (
              <label className="adv-toggle">
                <input
                  type="checkbox"
                  checked={override}
                  onChange={(e) => {
                    setOverride(e.target.checked);
                    setManualCost(standardCost !== null ? String(standardCost) : '');
                  }}
                />
                {t('Referee cost', 'Costo concordato')}
              </label>
            )}
            {override && (
              <label>
                {t('IP for this increase', 'PI per questo aumento')}
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={manualCost}
                  onChange={(e) => setManualCost(e.target.value)}
                />
              </label>
            )}
          </div>
        </>
      ) : (
        <p>
          {t('The skill has reached its maximum rank.', 'L’abilità ha raggiunto il grado massimo.')}
        </p>
      )}
      {track && Object.keys(track.credit).length > 0 && (
        <p className="adv-caps">
          {Object.entries(track.credit).map(([cap, n]) => (
            <span key={cap}>
              {n} {t('IP usable through', 'PI utilizzabili fino a')} +{cap}
            </span>
          ))}
        </p>
      )}
      <details
        className="adv-disclosure"
        onToggle={(e) => {
          if (e.currentTarget.open) {
            setAdjustRank(null);
            setAdjustCredit(null);
          }
        }}
      >
        <summary>{t('Referee correction', 'Correzione dell’arbitro')}</summary>
        <p>
          {t(
            'Correct increases earned in play or one credit balance. The creation rank is',
            'Correggi gli aumenti ottenuti in gioco o un singolo saldo. Il grado alla creazione è',
          )}{' '}
          +{base[id] ?? 0}.
        </p>
        <form
          className="adv-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!correctReason) void send(correctAction);
          }}
        >
          <label>
            {t('Increases earned in play', 'Aumenti ottenuti in gioco')}
            <input
              type="number"
              step="1"
              min="0"
              max={Math.max(0, 10 - (base[id] ?? 0))}
              required
              value={adjustRank}
              onChange={(e) => setAdjustRank(e.target.value)}
            />
          </label>
          <label>
            {t('Credit usable through rank', 'Credito utilizzabile fino al grado')}
            <select
              value={adjustCap}
              onChange={(e) => {
                setAdjustCap(e.target.value);
                setAdjustCredit(null);
              }}
            >
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  +{i + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Correct IP balance', 'Saldo PI corretto')}
            <input
              type="number"
              step="1"
              min="0"
              required
              value={adjustCredit}
              onChange={(e) => setAdjustCredit(e.target.value)}
            />
          </label>
          <HintButton className="button secondary" {...unavailable(correctReason)}>
            {t('Apply correction', 'Applica correzione')}
          </HintButton>
        </form>
      </details>
    </section>
  );
}
const withSubject = new Set(['martial', 'language', 'expert', 'instrument']);
function Desk({
  c,
  t,
  lang,
  rows,
  send,
  busy,
}: {
  c: Character;
  t: Translate;
  lang: Lang;
  rows: Row[];
  send: Send;
  busy: boolean;
}) {
  const [selected, setSelected] = useState(c.role ? skillKey(c, 'special') : 'notice'),
    [suffix, setSuffix] = useState('');
  const adding = selected.startsWith('new:'),
    base = adding ? selected.slice(4) : selected;
  const needsSubject = adding && withSubject.has(base);
  const traits = base === 'language' ? languageNames : base === 'martial' ? martialNames : [];
  const subject =
    base === 'language'
      ? canonicalLanguage(suffix)
      : (traits.find((s) => s.toLocaleLowerCase() === suffix.trim().toLocaleLowerCase()) ??
        suffix.trim());
  const rawKey = needsSubject ? base + ':' + subject : base;
  const key =
    rows.find(
      (row) =>
        row.key.toLowerCase() === rawKey.toLowerCase() ||
        (needsSubject &&
          base === 'language' &&
          row.key.startsWith('language:') &&
          canonicalLanguage(row.key.slice(9)) === subject),
    )?.key ?? rawKey;
  const known = new Set(rows.map((row) => row.key));
  if (c.role) known.add(skillKey(c, 'special'));
  const opts = Object.keys(skills)
    .filter((id) => withSubject.has(id) || !known.has(id))
    .sort((a, b) => label(a, c, lang).localeCompare(label(b, c, lang), lang));
  return (
    <>
      <div className="adv-form adv-select">
        <label>
          {t('Skill to improve', 'Abilità da migliorare')}
          <select
            value={selected}
            onChange={(e) => {
              setSelected(e.target.value);
              setSuffix('');
            }}
          >
            <optgroup label={t('On the dossier', 'Nel dossier')}>
              {[...known].map((id) => (
                <option key={id} value={id}>
                  {label(id, c, lang)}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('Learn another skill', 'Apprendi un’altra abilità')}>
              {opts.map((id) => (
                <option key={id} value={'new:' + id}>
                  {label(id, c, lang)}
                </option>
              ))}
            </optgroup>
            {adding && !opts.includes(base) && (
              <option value={selected}>{label(base, c, lang)}</option>
            )}
          </select>
        </label>
        {needsSubject && (
          <label>
            {t('Specialty', 'Specializzazione')}
            <input
              list={traits.length ? 'adv-specialties' : undefined}
              value={suffix}
              onChange={(e) => setSuffix(e.target.value)}
              maxLength={80}
            />
            {traits.length > 0 && (
              <datalist id="adv-specialties">
                {traits.map((s) => (
                  <option key={s} value={s}>
                    {base === 'language' ? languageName(s, lang) : s}
                  </option>
                ))}
              </datalist>
            )}
          </label>
        )}
      </div>
      {validTrackKey(key) ? (
        <Training key={key} {...{ c, k: key, t, lang, send, busy }} />
      ) : (
        <p>
          {t(
            'Enter the specialty to open its training record.',
            'Indica la specializzazione per aprire il relativo registro.',
          )}
        </p>
      )}
    </>
  );
}
export default function Advancement({ c, lang, t, update, readOnly = false }: Props) {
  const [feedback, setFeedback] = useState(''),
    [busy, setBusy] = useState(false),
    pending = useRef(false);
  const retired = readOnly || !!c.retiredAt,
    state = advancementFor(c),
    all = getPlaySkills(c);
  const keys = new Set([
    ...Object.keys(all)
      .filter((id) => all[id] > 0)
      .map((id) => skillKey(c, id)),
    ...Object.keys(state.tracks).filter(
      (id) => !id.startsWith('special:') || id === skillKey(c, 'special'),
    ),
  ]);
  const rows: Row[] = [...keys]
    .map((key) => ({
      key,
      name: label(key, c, lang),
      rank: all[key.startsWith('special:') ? 'special' : key] ?? 0,
      gain: state.tracks[key]?.gained ?? 0,
      total: availableFor(state.tracks[key], 0),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
  async function send(action: Action) {
    if (retired || pending.current) return;
    const result = applyAdvancement(c, action);
    if (result.error) {
      setFeedback(message(result.error, t));
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      const saved = await update({ advancement: result.state });
      setFeedback(
        saved
          ? t('Progress recorded.', 'Avanzamento registrato.')
          : t(
              'Local save failed. Export your dossier.',
              'Salvataggio locale fallito. Esporta il dossier.',
            ),
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="advancement">
      <h2>{t('Improvement Points', 'Punti Miglioramento')}</h2>
      <div className="adv-summary">
        <div>
          <span>{t('General reserve', 'Riserva generale')}</span>
          <strong>
            {state.general} {t('IP', 'PI')}
          </strong>
        </div>
        <div>
          <span>{t('Skill-specific IP', 'PI assegnati alle abilità')}</span>
          <strong>{rows.reduce((n, r) => n + r.total, 0)}</strong>
        </div>
        <div>
          <span>{t('Increases in play', 'Aumenti in gioco')}</span>
          <strong>{rows.reduce((n, r) => n + r.gain, 0)}</strong>
        </div>
      </div>
      {!retired && (
        <>
          <Reserve c={c} general={state.general} {...{ t, send, busy }} />
          <Desk {...{ c, t, lang, rows, send, busy }} />
          <p className="adv-status" role="status">
            {feedback}
          </p>
        </>
      )}
      <Register rows={rows} t={t} />
    </div>
  );
}
