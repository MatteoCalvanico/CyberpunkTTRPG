import { useState } from 'react';
import { locations } from '../../market.ts';
import { amt, points, statIds } from '../../rules.ts';
import { stats } from '../../rules-data.ts';
import { advancementFor, specialRank } from '../../play/advancement.ts';
import { sessionFor, sessionValues } from '../../play/session.ts';
import { itemStatus, reportSkills } from '../../play/report.ts';
import { woundName } from '../play/LiveControls.tsx';
import SkillTable from '../play/SkillTable.tsx';
import FinalReport, {
  EvidenceButton,
  ReportFrame,
  ReportRows,
  type ReportProps,
} from './FinalReport.tsx';
import './dossier.css';

function CurrentDossier(props: ReportProps & { heading: string }) {
  const { c, t, lang, art } = props;
  const s = sessionFor(c),
    v = sessionValues(c, s);
  const money = (n: number) => amt(n, lang) + ' eb';
  const save = (target: number | null) => (target === null ? '—' : '1D10 ≤ ' + target);
  const flags = [woundName(v.wound.band, t)];
  if (s.stunned) flags.push(t('Stunned', 'Stordito'));
  if (s.stabilized) flags.push(t('Stabilized', 'Stabilizzato'));
  if (s.dead) flags.push(t('Deceased', 'Deceduto'));
  const vitals = [
    [t('Damage taken', 'Danni subiti'), amt(s.wounds, lang) + ' · ' + flags.join(' · ')],
    [t('Stun/shock save', 'TS stordimento'), save(v.wound.stun)],
    [t('Death save', 'TS morte'), save(v.wound.death)],
    [t('Luck remaining', 'Fortuna rimasta'), v.luck + ' / ' + v.stats.LUCK],
    [t('Humanity', 'Umanità'), amt(s.humanity, lang) + ' · EMP ' + v.stats.EMP],
  ];
  if (s.lastSave) {
    const { kind, die, target } = s.lastSave;
    vitals.push([
      t('Last save', 'Ultimo TS'),
      [
        kind === 'stun' ? t('Stun', 'Stordimento') : t('Death', 'Morte'),
        die + ' / ' + target,
        die <= target ? t('Passed', 'Superato') : t('Failed', 'Fallito'),
      ].join(' · '),
    ]);
  }
  const sessionRows = [
    [t('Campaign', 'Campagna'), s.campaign],
    [t('Session or job', 'Sessione o incarico'), s.sessionName],
    [t('Date', 'Data'), s.date],
    [
      t('Reputation', 'Reputazione'),
      String(s.reputation) + (s.reputationNote ? ' · ' + s.reputationNote : ''),
    ],
    [t('Contacts', 'Contatti'), s.contacts],
    [t('Session notes', 'Appunti di sessione'), s.notes],
  ];
  const inventory = new Map(s.items.map((item) => [item.uid, item]));
  return (
    <ReportFrame {...props} rank={specialRank(c)}>
      {(inspect) => (
        <>
          <h3>{t('Session record', 'Registro di sessione')}</h3>
          <ReportRows items={sessionRows.filter(([, value]) => value)} />
          <h3>{t('Vital signs', 'Parametri vitali')}</h3>
          <ReportRows items={vitals} />
          <h3>{t('Effective attributes', 'Attributi effettivi')}</h3>
          <dl className="dossier-stats">
            {statIds.map((id) => (
              <div key={id}>
                <dt>
                  <strong>{id}</strong> {t(...stats[id])}
                </dt>
                <dd>
                  {v.stats[id]}
                  {v.stats[id] !== s.baseline[id] && (
                    <small>
                      {t('Base', 'Base')} {s.baseline[id]}
                    </small>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <ReportRows
            items={[
              [
                t('Initiative', 'Iniziativa'),
                '1D10 + ' +
                  v.initiative +
                  (v.hasSandevistan ? ' (+3 ' + t('while active', 'se attivo') + ')' : ''),
              ],
              [
                t('Movement', 'Movimento'),
                t('Run', 'Corsa') +
                  ' ' +
                  v.run +
                  ' m · ' +
                  t('Leap', 'Salto') +
                  ' ' +
                  v.leap +
                  ' m' +
                  (v.vertical ? ' · ' + t('Vertical', 'Verticale') + ' ' + v.vertical + ' m' : ''),
              ],
              [
                t('Body', 'Costituzione'),
                t('Carry', 'Trasporto') +
                  ' ' +
                  v.carry +
                  ' kg · ' +
                  t('Lift', 'Sollevamento') +
                  ' ' +
                  v.lift +
                  ' kg · BTM ' +
                  v.btm,
              ],
              [
                t('Armor', 'Armatura'),
                Object.entries(v.sp)
                  .map(([id, sp]) => t(...locations[id]) + ' ' + sp)
                  .join(' · ') +
                  ' · EV ' +
                  v.ev,
              ],
            ]}
          />
          <h3>{t('Skills and improvement points', 'Abilità e punti miglioramento')}</h3>
          <ReportRows
            items={[
              [
                t('General reserve', 'Riserva generale'),
                amt(advancementFor(c).general, lang) + ' ' + t('IP', 'PI'),
              ],
            ]}
          />
          <SkillTable t={t} rows={reportSkills(c, lang, v.stats)} withPoints />
          <h3>{t('Finances and inventory', 'Finanze e inventario')}</h3>
          <ReportRows items={[[t('Balance', 'Saldo'), money(s.cash)]]} />
          {s.ledger.length > 0 && (
            <details className="dossier-ledger">
              <summary>
                {t('Transaction history', 'Storico movimenti')} ({s.ledger.length})
              </summary>
              <ReportRows
                items={s.ledger.map((entry) => [
                  t(...entry.label),
                  (entry.amount > 0 ? '+' : '') + money(entry.amount),
                ])}
              />
            </details>
          )}
          {s.items.length > 0 ? (
            <ul className="evidence-strip dossier-equipment">
              {s.items.map((item) => (
                <li key={item.uid}>
                  <EvidenceButton {...{ item, art, lang, inspect }} />
                  <span>{itemStatus(item, inventory, lang, t)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t('No equipment recorded.', 'Nessun equipaggiamento registrato.')}</p>
          )}
        </>
      )}
    </ReportFrame>
  );
}

export default function PlayDossier(props: ReportProps) {
  const [original, setOriginal] = useState(false);
  const currentLabel = props.t('Current dossier', 'Dossier aggiornato'),
    originalLabel = props.t('Original dossier', 'Dossier originale');
  return (
    <section className="play-dossier">
      <fieldset className="dossier-editions">
        <legend>{props.t('Dossier version', 'Versione del dossier')}</legend>
        <label>
          <input
            type="radio"
            name="dossier-version"
            checked={!original}
            onChange={() => setOriginal(false)}
          />
          {currentLabel}
        </label>
        <label>
          <input
            type="radio"
            name="dossier-version"
            checked={original}
            onChange={() => setOriginal(true)}
          />
          {originalLabel}
        </label>
      </fieldset>
      {original ? (
        <FinalReport {...props} heading={originalLabel} rank={points(props.c).special ?? 0} />
      ) : (
        <CurrentDossier {...props} heading={currentLabel} />
      )}
    </section>
  );
}
