import { lazy, Suspense, useState } from 'react';
import { roleFor } from '../../model/character.ts';
import { hashFor, type PlayTab } from '../../model/library.ts';
import type { BuilderProps } from '../../model/types.ts';
import type { Artwork } from '../../art/useArtwork.ts';
import type { SaveState } from '../../hooks/useDossiers.ts';
import useObjectUrl from '../../hooks/useObjectUrl.ts';
import { specialRank, getPlaySkills } from '../../play/advancement.ts';
import { sessionValues } from '../../play/session.ts';
import { skillLabel, statIds } from '../../rules.ts';
import { skills } from '../../rules-data.ts';
import LiveSheet from './LiveSheet.tsx';
import './play-desk.css';

const Advancement = lazy(() => import('./Advancement.tsx'));
const FinalReport = lazy(() => import('../review/FinalReport.tsx'));

type DossierProps = Pick<BuilderProps, 'c' | 't' | 'lang'>;
interface PlayProps extends DossierProps, Pick<BuilderProps, 'update'> {
  art: Artwork;
  tab: PlayTab;
  readOnly: boolean;
  saveState: SaveState;
  onExport: () => void;
  onRestore: () => void;
}

function SkillTable({ c, t, lang }: DossierProps) {
  const values = sessionValues(c).stats;
  const rows = Object.entries(getPlaySkills(c))
    .filter(([, rank]) => rank > 0)
    .map(([id, rank]) => {
      const attr = skills[id.split(':')[0]]?.stat;
      const stat = statIds.find((key) => key === attr);
      return {
        id,
        label: skillLabel(id, c, lang),
        rank,
        stat,
        base: stat ? values[stat] + rank : null,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label, lang));
  return (
    <>
      <p>
        {t(
          'Base = current attribute + skill rank, before the die roll and situational modifiers.',
          'Base = attributo corrente + grado dell’abilità, prima del tiro e dei modificatori di situazione.',
        )}
      </p>
      <table>
        <thead>
          <tr>
            {[t('Skill', 'Abilità'), t('Rank', 'Grado'), t('Stat', 'Attr.'), t('Base', 'Base')].map(
              (title) => (
                <th key={title} scope="col">
                  {title}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">{row.label}</th>
              <td>{row.rank}</td>
              <td>{row.stat ?? '—'}</td>
              <td>{row.base ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
function SkillReference(props: DossierProps) {
  const [open, setOpen] = useState(false);
  return (
    <details className="check-skills" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{props.t('Skill check reference', 'Prontuario delle prove di abilità')}</summary>
      {open && <SkillTable {...props} />}
    </details>
  );
}
export default function PlayDesk({
  c,
  t,
  lang,
  art,
  tab,
  readOnly,
  saveState,
  update,
  onExport,
  onRestore,
}: PlayProps) {
  const url = useObjectUrl(c.portrait);
  const role = roleFor(c.role);
  const l = lang === 'it' ? 1 : 0;
  const forTab = (next: PlayTab) =>
    hashFor({ view: readOnly ? 'record' : 'play', id: c.id, tab: next });
  const saveLabel = {
    local: t('Local dossier', 'Dossier locale'),
    saving: t('Saving…', 'Salvataggio…'),
    saved: t('Saved locally', 'Salvato in locale'),
    error: t('Save failed', 'Salvataggio fallito'),
    conflict: t('Conflict · local copy', 'Conflitto · copia locale'),
  }[saveState];
  const tabs: [PlayTab, string][] = [
    ['sheet', t('Session sheet', 'Scheda di sessione')],
    ['advance', t('Advancement', 'Avanzamento')],
    ['dossier', t('Original dossier', 'Dossier originale')],
  ];
  return (
    <div className="play-desk">
      <a className="desk-back" href={readOnly ? '#archive' : '#roster'}>
        ← {readOnly ? t('Archive', 'Archivio') : 'Roster'}
      </a>
      <header className="play-mast">
        {(url || role) && (
          <img
            className="desk-photo"
            src={url || art.role(c.role)}
            srcSet={url ? undefined : art.posterSrcSet(c.role, 256)}
            sizes="86px"
            width="86"
            height="106"
            alt=""
          />
        )}
        <div className="desk-id">
          <small>
            {readOnly ? t('Archived dossier', 'Dossier archiviato') : t('Play', 'Gioca')}
          </small>
          <h1>{c.handle}</h1>
          <p>
            {role?.name[l]} · {role?.special[l]} +{specialRank(c)}
          </p>
          {c.session?.campaign && <p>{c.session.campaign}</p>}
        </div>
        <div className="desk-actions">
          {readOnly ? (
            <button className="button secondary" onClick={onRestore}>
              {t('Restore to roster', 'Ripristina nel roster')}
            </button>
          ) : (
            <span role="status" className={'save-status ' + saveState}>
              {saveLabel}
            </span>
          )}
          {saveState === 'error' && !readOnly && (
            <button type="button" onClick={() => void update({})}>
              {t('Retry save', 'Riprova il salvataggio')}
            </button>
          )}
          <button className="button secondary" onClick={onExport}>
            {t('Export ZIP', 'Esporta ZIP')}
          </button>
        </div>
      </header>
      <nav className="desk-tabs" aria-label={t('Character sheet', 'Scheda personaggio')}>
        {tabs.map(([key, title]) => (
          <a key={key} href={forTab(key)} aria-current={tab === key ? 'page' : undefined}>
            {title}
          </a>
        ))}
      </nav>
      <Suspense fallback={<p role="status">{t('Opening section…', 'Apertura della sezione…')}</p>}>
        {tab === 'sheet' && (
          <>
            {!readOnly && (c.advancement?.general ?? 0) > 0 && (
              <p className="desk-reserve">
                <a href={forTab('advance')}>
                  {t('Allocate saved IP', 'Assegna i PI in riserva')} ({c.advancement?.general}) →
                </a>
              </p>
            )}
            <SkillReference {...{ c, t, lang }} />
            <LiveSheet
              {...{ c, t, lang, art, update, readOnly }}
              onAdvance={() => {
                location.hash = forTab('advance');
              }}
            />
          </>
        )}
        {tab === 'advance' && <Advancement {...{ c, t, lang, update, readOnly }} />}
        {tab === 'dossier' && (
          <section>
            <h2>{t('Dossier at character creation', 'Dossier alla creazione del personaggio')}</h2>
            <FinalReport {...{ c, t, lang, art }} portraitUrl={url} />
          </section>
        )}
      </Suspense>
    </div>
  );
}
