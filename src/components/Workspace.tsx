import { HintButton } from './ControlHint.tsx';
import { unavailable } from './unavailable.ts';
import type { Collection } from '../model/library.ts';
import type { Artwork } from '../art/useArtwork.ts';
import type { Character, Lang, StepId, Translate } from '../model/types.ts';
import { useState } from 'react';
import { steps, stepIndex } from '../model/character.ts';
import type { SaveState } from '../hooks/useDossiers.ts';
export type WorkspaceView = 'builder' | 'roster' | 'archive';
interface WorkspaceProps {
  lang: Lang;
  t: Translate;
  art: Artwork;
}
interface HeaderProps extends WorkspaceProps {
  view: WorkspaceView;
  onLanguage: (lang: Lang) => void;
}
interface SidebarProps extends WorkspaceProps {
  c: Character;
  saveState: SaveState;
  onStep: (step: StepId) => void;
  onExport: () => void;
  onCredits: () => void;
}
const pad = (n: number) => String(n).padStart(2, '0');
export function WorkspaceHeader({ view, lang, t, onLanguage, art }: HeaderProps) {
  return (
    <header className="top">
      <div className="top-in">
        {art.logo && (
          <a
            className="brand"
            href="#builder"
            aria-label={t(
              'Cyberpunk 2020 character builder',
              'Creatore di personaggi Cyberpunk 2020',
            )}
          >
            <img
              className="brand-logo"
              src={art.logo}
              srcSet={art.logoSrcSet}
              sizes="(max-width: 345px) 118px, (max-width: 515px) 125px, (max-width: 750px) 145px, 178px"
              width="1207"
              height="329"
              alt="Cyberpunk 2020"
            />
          </a>
        )}
        <nav aria-label={t('Workspace', 'Area di lavoro')}>
          {(
            [
              ['builder', t('Builder', 'Creatore')],
              ['roster', 'Roster'],
              ['archive', t('Archive', 'Archivio')],
            ] as const
          ).map(([key, title]) => (
            <a key={key} href={'#' + key} aria-current={view === key ? 'page' : undefined}>
              {title}
            </a>
          ))}
        </nav>
        <div className="languages" aria-label={t('Interface language', 'Lingua interfaccia')}>
          {(['en', 'it'] as const).map((key) => (
            <button
              type="button"
              key={key}
              lang={key}
              aria-label={key === 'en' ? 'English' : 'Italiano'}
              aria-pressed={lang === key}
              onClick={() => onLanguage(key)}
            >
              {key.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
export function Sidebar({ c, lang, t, art, saveState, onStep, onExport, onCredits }: SidebarProps) {
  const [expanded, setExpanded] = useState(false);
  const position = stepIndex(c.step);
  const labels = {
    local: t('New dossier', 'Nuovo dossier'),
    saving: t('Saving…', 'Salvataggio…'),
    saved: t('Saved locally', 'Salvato in locale'),
    error: t('Save failed · export ZIP', 'Salvataggio fallito · esporta ZIP'),
    conflict: t('Conflict · local copy', 'Conflitto · copia locale'),
  };
  const move = (id: StepId) => {
    onStep(id);
    setExpanded(false);
  };
  return (
    <aside className={'side ' + (expanded ? 'expanded' : '')}>
      <div className="rail-heading">
        <span>{t('DOSSIER INDEX', 'INDICE DOSSIER')}</span>
        <b>{pad(position + 1)} / 08</b>
      </div>
      <button
        className="mobile-outline"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {steps[position].name[lang === 'it' ? 1 : 0]} <span>{expanded ? '−' : '+'}</span>
      </button>
      <ol className="index">
        {steps.map((s, i) => (
          <li key={s.id}>
            <HintButton
              type="button"
              data-step={s.id}
              aria-current={c.step === s.id ? 'step' : undefined}
              {...unavailable(
                i > c.furthest &&
                  t(
                    `Complete “${steps[c.furthest].name[0]}” and continue to unlock later steps.`,
                    `Completa «${steps[c.furthest].name[1]}» e prosegui per sbloccare le fasi successive.`,
                  ),
              )}
              onClick={() => move(s.id)}
            >
              <span className="index-num">{pad(i + 1)}</span>
              <span>{s.name[lang === 'it' ? 1 : 0]}</span>
              {c.step === s.id && <i aria-hidden="true" />}
            </HintButton>
          </li>
        ))}
      </ol>
      <div className="rail-source">
        <button className="book-reference" onClick={onCredits}>
          {art.cover && (
            <img src={art.cover} srcSet={art.coverSrcSet} sizes="37px" loading="lazy" alt="" />
          )}
          <span>
            Cyberpunk 2020<small>{t('Core rulebook', 'Manuale base')} · 2.01</small>
          </span>
        </button>
        <span className={'save-status ' + saveState} role="status">
          {labels[saveState]}
        </span>
        <button className="export-rail" onClick={onExport}>
          ↓ {t('Export ZIP', 'Esporta ZIP')}
        </button>
      </div>
    </aside>
  );
}
export function SectionHeading({
  step,
  lang,
  t,
  art,
}: WorkspaceProps & { step: StepId | Collection }) {
  const index = stepIndex(step);
  const copy = {
    role: [
      'Role wall',
      'Parete dei ruoli',
      'Open a poster to see the career skills and choose your role.',
      'Apri un manifesto per vedere le abilità di carriera e scegliere il ruolo.',
    ],
    identity: ['Identification record', 'Verbale d’identificazione'],
    stats: ['Stat console', 'Banco caratteristiche'],
    life: ['Lifepath', 'Percorso di vita'],
    skills: ['Skills ledger', 'Registro abilità'],
    gear: ['Street market', 'Mercato di strada'],
    portrait: ['Forensic photo station', 'Postazione fotografica forense'],
    review: ['Final report', 'Rapporto finale'],
    archive: [
      'Character archive',
      'Archivio personaggi',
      'Retired characters and their last sheets.',
      'I personaggi ritirati e le loro ultime schede.',
    ],
    roster: [
      'Roster',
      'Roster',
      'Choose a character for your session.',
      'Scegli il personaggio per la partita.',
    ],
    drafts: [
      'Drafts',
      'Bozze',
      'Continue a character in creation.',
      'Riprendi la creazione di un personaggio.',
    ],
  }[step];
  return (
    <header className={'section-head ' + (step === 'role' ? 'wall-heading' : '')}>
      {step === 'role' && art.ready && (
        <picture>
          {art.mobileHeroSrcSet && (
            <source media="(max-width: 515px)" srcSet={art.mobileHeroSrcSet} sizes="48vw" />
          )}
          <img
            className="wall-backdrop"
            alt=""
            src={art.hero}
            srcSet={art.heroSrcSet}
            sizes="(max-width: 515px) 48vw, (max-width: 750px) 53vw, (max-width: 1050px) calc(55vw - 120px), (max-width: 1580px) 42vw, 655px"
            fetchPriority="high"
          />
        </picture>
      )}
      <div className="section-lead">
        <div className="context-line">
          <span className="signal" aria-hidden="true"></span>
          {index >= 0
            ? t('STEP', 'FASE') + ' ' + pad(index + 1) + ' / 08'
            : t('LOCAL STORAGE', 'ARCHIVIO LOCALE')}
        </div>
        <h1 id="view-title" tabIndex={-1}>
          {copy[lang === 'it' ? 1 : 0]}
        </h1>
        {copy[2] && <p>{t(copy[2], copy[3])}</p>}
      </div>
    </header>
  );
}
