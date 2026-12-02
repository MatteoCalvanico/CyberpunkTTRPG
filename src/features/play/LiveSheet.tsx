import { useMemo, useState } from 'react';
import type { Artwork } from '../../art/useArtwork.ts';
import type { Character, Lang, Translate } from '../../model/types.ts';
import { stats } from '../../rules-data.ts';
import { amt, die, statIds } from '../../rules.ts';
import {
  applySave,
  sessionFor,
  sessionValues,
  setBaseStat,
  setWounds,
  type SessionState,
} from '../../play/session.ts';
import { LiveNumber, woundName, type SessionControls } from './LiveControls.tsx';
import LiveInventory from './LiveInventory.tsx';
import {
  HintButton,
  HintInput,
  HintTextarea,
  ReadOnlyReason,
} from '../../components/ControlHint.tsx';
import './live-sheet.css';

interface Props {
  c: Character;
  lang: Lang;
  t: Translate;
  art: Artwork;
  update: (patch: Partial<Character>) => Promise<boolean>;
  onAdvance?: () => void;
  readOnly?: boolean;
}
type Current = ReturnType<typeof sessionValues>;
function VitalSigns({ s, save, t, readOnly, values }: SessionControls & { values: Current }) {
  const wound = values.wound;
  function wounds(n: number) {
    save(setWounds(s, n));
  }
  return (
    <section className="live-panel" aria-label={t('Condition', 'Condizione')}>
      <header>
        <h3>{t('Wounds & saves', 'Ferite e tiri salvezza')}</h3>
        <small>pp. 102–105</small>
      </header>
      <div className="live-condition">
        <div>
          <span>{t('Wound state', 'Stato delle ferite')}</span>
          <strong>{woundName(wound.band, t)}</strong>
        </div>
        <label>
          {t('Damage taken', 'Danni subiti')}
          <LiveNumber
            title={t('Damage taken', 'Danni subiti')}
            min={0}
            max={Number.MAX_SAFE_INTEGER}
            value={s.wounds}
            set={wounds}
            readOnly={readOnly}
          />
        </label>
      </div>
      <div className="live-track" aria-label={t('Wound track', 'Traccia delle ferite')}>
        {Array.from({ length: Math.min(12, Math.max(10, wound.band + 1)) }, (_, band) => (
          <div className={'live-band' + (band === wound.band ? ' is-current' : '')} key={band}>
            <small>{woundName(band, t)}</small>
            <div>
              {Array.from({ length: 4 }, (_, i) => {
                const n = 4 * band + i + 1;
                return (
                  <HintButton
                    type="button"
                    key={n}
                    className={n <= s.wounds ? 'marked' : ''}
                    disabled={readOnly}
                    aria-label={t('Damage', 'Danni') + ' ' + n}
                    aria-pressed={n <= s.wounds}
                    onClick={() => wounds(s.wounds === n ? n - 1 : n)}
                  >
                    {n}
                  </HintButton>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="live-saves">
        {(['stun', 'death'] as const).map((kind) => {
          const target = wound[kind];
          const name =
            kind === 'stun' ? t('Stun/shock save', 'TS stordimento') : t('Death save', 'TS morte');
          const reason = s.dead
            ? t('This character is marked deceased.', 'Il personaggio è segnato come deceduto.')
            : kind === 'death' && s.stabilized
              ? t(
                  'No death save is required while stabilized.',
                  'Il personaggio è stabilizzato: il tiro salvezza contro la morte non è richiesto.',
                )
              : target === null
                ? kind === 'death' && wound.mortal === null
                  ? t(
                      'A death save starts at Mortal 0.',
                      'Il tiro contro la morte si effettua da Mortale 0.',
                    )
                  : s.wounds === 0
                    ? t(
                        'Record damage before rolling a stun save.',
                        'Segna i danni prima di tirare per lo stordimento.',
                      )
                    : t(
                        'This wound state exceeds the save table.',
                        'Questo stato supera la scala dei tiri salvezza del manuale.',
                      )
                : undefined;
          return (
            <div key={kind}>
              <span>{name}</span>
              <b>{target === null ? '—' : '1D10 ≤ ' + target}</b>
              {!readOnly && (
                <HintButton
                  type="button"
                  disabled={Boolean(reason)}
                  data-disabled-reason={reason}
                  aria-label={name + ' · 1D10'}
                  onClick={() => {
                    if (target !== null && !reason) save(applySave(s, kind, die(10), target));
                  }}
                >
                  {t('Roll', 'Tira')} 1D10
                </HintButton>
              )}
            </div>
          );
        })}
      </div>
      {s.lastSave && (
        <p className="live-result" role="status">
          {t('Last save', 'Ultimo TS')} ·{' '}
          {s.lastSave.kind === 'stun' ? t('Stun', 'Stordimento') : t('Death', 'Morte')} ·{' '}
          {s.lastSave.die} / {s.lastSave.target} ·{' '}
          <b>
            {s.lastSave.die <= s.lastSave.target ? t('Passed', 'Superato') : t('Failed', 'Fallito')}
          </b>
        </p>
      )}
      <div className="live-flags">
        <label>
          <HintInput
            type="checkbox"
            checked={s.stunned}
            disabled={readOnly}
            onChange={(e) => save({ ...s, stunned: e.target.checked })}
          />
          {t('Stunned', 'Stordito')}
        </label>
        <label>
          <HintInput
            type="checkbox"
            checked={s.stabilized}
            disabled={readOnly || wound.mortal === null}
            data-disabled-reason={
              !readOnly && wound.mortal === null
                ? t(
                    'Only a mortally wounded character can be stabilized.',
                    'La stabilizzazione si applica dalle ferite di grado Mortale.',
                  )
                : undefined
            }
            onChange={(e) => save({ ...s, stabilized: e.target.checked })}
          />
          {t('Stabilized', 'Stabilizzato')}
        </label>
        <label>
          <HintInput
            type="checkbox"
            checked={s.dead}
            disabled={readOnly}
            onChange={(e) => save({ ...s, dead: e.target.checked })}
          />
          {t('Deceased', 'Deceduto')}
        </label>
      </div>
      {wound.mortal !== null && (
        <p className="live-help">
          {t(
            'A mortally wounded character makes a death save each turn until stabilized. New damage breaks stabilization.',
            'Un personaggio con ferite mortali tira un TS morte ogni turno fino alla stabilizzazione. Nuovi danni interrompono la stabilizzazione.',
          )}
        </p>
      )}
    </section>
  );
}
function SessionJournal({ s, save, t, readOnly }: SessionControls) {
  return (
    <section className="live-panel">
      <header>
        <h3>{t('Campaign journal', 'Diario di campagna')}</h3>
      </header>
      <div className="live-form-grid">
        {(
          [
            ['campaign', t('Campaign', 'Campagna'), 'text'],
            ['sessionName', t('Session or job', 'Sessione o incarico'), 'text'],
            ['date', t('Session date', 'Data sessione'), 'date'],
          ] as const
        ).map(([field, label, type]) => (
          <label key={field}>
            {label}
            <HintInput
              type={type}
              readOnly={readOnly}
              value={s[field]}
              onChange={(e) => save({ ...s, [field]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <label>
        {t('Session notes', 'Appunti di sessione')}
        <HintTextarea
          aria-label={t('Session notes', 'Appunti di sessione')}
          rows={7}
          readOnly={readOnly}
          value={s.notes}
          onChange={(e) => save({ ...s, notes: e.target.value })}
        />
      </label>
      <label>
        {t('Contacts, allies and enemies', 'Contatti, alleati e nemici')}
        <HintTextarea
          aria-label={t('Contacts, allies and enemies', 'Contatti, alleati e nemici')}
          rows={3}
          readOnly={readOnly}
          value={s.contacts}
          onChange={(e) => save({ ...s, contacts: e.target.value })}
        />
      </label>
      <div className="live-form-grid">
        <label>
          {t('Reputation', 'Reputazione')}
          <LiveNumber
            title={t('Reputation', 'Reputazione')}
            value={s.reputation}
            min={0}
            max={10}
            set={(n) => save({ ...s, reputation: n })}
            readOnly={readOnly}
          />
        </label>
        <label>
          {t('Known for', 'Noto per')}
          <HintInput
            value={s.reputationNote}
            readOnly={readOnly}
            onChange={(e) => save({ ...s, reputationNote: e.target.value })}
          />
        </label>
      </div>
      <p className="live-help">
        {t(
          'Reputation is awarded by the referee on a scale from 1 to 10. Use 0 for an unknown character.',
          'Il master assegna la reputazione da 1 a 10. Usa 0 per un personaggio sconosciuto.',
        )}{' '}
        · pp. 54–55
      </p>
    </section>
  );
}

export default function LiveSheet({ c, lang, t, art, update, onAdvance, readOnly = false }: Props) {
  const [view, setView] = useState<'status' | 'inventory' | 'journal'>('status');
  const s = useMemo(() => sessionFor(c), [c]),
    values = useMemo(() => sessionValues(c, s), [c, s]);
  const save = (next: SessionState) => {
    if (!readOnly) void update({ session: next });
  };
  const controls = { s, save, t, lang, readOnly };
  const remaining = t('Luck available', 'Fortuna disponibile');
  return (
    <ReadOnlyReason.Provider
      value={
        readOnly
          ? t(
              'Restore this character to the roster to edit the sheet.',
              'Ripristina il personaggio nel roster per modificare la scheda.',
            )
          : undefined
      }
    >
      <div className="live-sheet">
        <nav
          className="live-nav"
          aria-label={t('Session sheet sections', 'Sezioni della scheda di sessione')}
        >
          {(
            [
              ['status', t('Condition & stats', 'Condizione e attributi')],
              ['inventory', t('Gear & funds', 'Inventario e fondi')],
              ['journal', t('Journal', 'Diario')],
            ] as const
          ).map(([key, title]) => (
            <button
              type="button"
              key={key}
              aria-pressed={view === key}
              onClick={() => setView(key)}
            >
              {title}
            </button>
          ))}
        </nav>
        {view === 'status' && (
          <>
            <VitalSigns {...controls} values={values} />
            <section className="live-panel">
              <header>
                <h3>{t('Luck & humanity', 'Fortuna e umanità')}</h3>
                <small>pp. 26, 73–75</small>
              </header>
              <div className="live-vitals">
                <div>
                  <span>{remaining}</span>
                  <strong>
                    {values.luck} / {s.baseline.LUCK}
                  </strong>
                  <label>
                    {t('Luck spent', 'Fortuna spesa')}
                    <LiveNumber
                      title={t('Luck spent', 'Fortuna spesa')}
                      value={s.luckSpent}
                      min={0}
                      max={s.baseline.LUCK}
                      set={(n) => save({ ...s, luckSpent: n })}
                      readOnly={readOnly}
                    />
                  </label>
                  {!readOnly && (
                    <div className="live-actions">
                      <HintButton
                        type="button"
                        disabled={!values.luck}
                        data-disabled-reason={
                          !values.luck
                            ? t(
                                'All available Luck has been spent.',
                                'Hai già speso tutta la Fortuna disponibile.',
                              )
                            : undefined
                        }
                        onClick={() => save({ ...s, luckSpent: s.luckSpent + 1 })}
                      >
                        {t('Spend 1 Luck', 'Spendi 1 Fortuna')}
                      </HintButton>
                      <HintButton
                        type="button"
                        disabled={!s.luckSpent}
                        data-disabled-reason={
                          !s.luckSpent
                            ? t('Luck is already at its maximum.', 'La Fortuna è già al massimo.')
                            : undefined
                        }
                        onClick={() => save({ ...s, luckSpent: 0 })}
                      >
                        {t('Restore at session end', 'Ripristina a fine sessione')}
                      </HintButton>
                    </div>
                  )}
                </div>
                <div>
                  <label>
                    {t('Current humanity', 'Umanità corrente')}
                    <LiveNumber
                      title={t('Current humanity', 'Umanità corrente')}
                      value={s.humanity}
                      step={0.1}
                      readOnly={readOnly}
                      set={(n) => save({ ...s, humanity: n })}
                    />
                  </label>
                  <span>
                    {t('Effective empathy', 'Empatia effettiva')} <b>{values.stats.EMP}</b>
                  </span>
                  {values.stats.EMP <= 0 && (
                    <p className="live-help">
                      {t(
                        'At zero Empathy, the referee takes control of the character (p. 73).',
                        'A Empatia zero, il personaggio passa al master (p. 73).',
                      )}
                    </p>
                  )}
                </div>
              </div>
            </section>
            <section className="live-panel">
              <header>
                <h3>{t('Current attributes', 'Attributi correnti')}</h3>
                <small>pp. 25–29, 103</small>
              </header>
              <p className="live-help">
                {t(
                  'Edit the base for play. The effective value includes implants, armor and wound penalties.',
                  'Modifica la base in partita. Il valore effettivo include impianti, armatura e penalità da ferite.',
                )}
              </p>
              <div className="live-attributes">
                {statIds.map((id) => (
                  <div key={id}>
                    <label>
                      <b>{id}</b>
                      <span>{t(...stats[id])}</span>
                      <LiveNumber
                        title={t('Play base', 'Base in partita') + ' ' + id}
                        value={s.baseline[id]}
                        min={1}
                        max={999}
                        readOnly={readOnly}
                        set={(n) => save(setBaseStat(s, id, n))}
                      />
                    </label>
                    <span>
                      {t('Effective', 'Effettivo')} <strong>{values.stats[id]}</strong>
                    </span>
                  </div>
                ))}
              </div>
              <dl className="live-derived">
                {[
                  [
                    t('Initiative', 'Iniziativa'),
                    '1D10 + ' +
                      values.initiative +
                      (values.hasSandevistan ? ' (+3 ' + t('while active', 'se attivo') + ')' : ''),
                  ],
                  [t('Run', 'Corsa'), values.run + ' m'],
                  [t('Leap', 'Salto'), values.leap + ' m'],
                  [t('Carry', 'Trasporto'), values.carry + ' kg'],
                  [t('Lift', 'Sollevamento'), values.lift + ' kg'],
                  ['BTM', values.btm],
                  ['EV', values.ev],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              {onAdvance && !readOnly && (
                <button type="button" onClick={onAdvance}>
                  {t('Open skill advancement', 'Apri avanzamento abilità')}
                </button>
              )}
            </section>
          </>
        )}
        {view === 'inventory' && (
          <LiveInventory
            {...controls}
            art={art}
            sp={values.sp}
            excessLayers={values.excessLayers}
          />
        )}
        {view === 'journal' && <SessionJournal {...controls} />}
        {readOnly && (
          <p className="live-help">
            {t('Archived session sheet', 'Scheda di sessione archiviata')} · {t('Balance', 'Saldo')}{' '}
            {amt(s.cash, lang)} eb
          </p>
        )}
      </div>
    </ReadOnlyReason.Provider>
  );
}
