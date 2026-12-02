import { useState } from 'react';
import { steps, stepIndex } from '../model/character.js';
const pad = (n) => String(n).padStart(2, '0');
export function WorkspaceHeader({ view, lang, t, onView, onLanguage, art }) {
  return (
    <header className="top">
      <div className="top-in">
        <a className="brand" href="#builder" onClick={() => onView('builder')}>
          <span aria-hidden="true">▰</span> STREETFOLIO
          <span className="cursor" aria-hidden="true">
            _
          </span>
        </a>
        {art.logo && (
          <span className="edition-lockup">
            {t('for', 'per')} <img src={art.logo} alt="Cyberpunk 2020" />
          </span>
        )}
        <nav aria-label={t('Workspace', 'Area di lavoro')}>
          {[
            ['builder', t('Builder', 'Creatore')],
            ['archive', t('Archive', 'Archivio')],
          ].map(([key, title]) => (
            <a
              key={key}
              href={'#' + key}
              aria-current={view === key ? 'page' : undefined}
              onClick={() => onView(key)}
            >
              {title}
            </a>
          ))}
        </nav>
        <div className="languages" aria-label={t('Interface language', 'Lingua interfaccia')}>
          {['en', 'it'].map((key) => (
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
export function Sidebar({ c, lang, t, art, saveState, onStep, onExport, onCredits }) {
  const [expanded, setExpanded] = useState(false);
  const position = stepIndex(c.step);
  const labels = {
    local: t('New dossier', 'Nuovo dossier'),
    saving: t('Saving…', 'Salvataggio…'),
    saved: t('Saved locally', 'Salvato in locale'),
    error: t('Save failed · export ZIP', 'Salvataggio fallito · esporta ZIP'),
  };
  const move = (id) => {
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
            <button
              type="button"
              data-step={s.id}
              aria-current={c.step === s.id ? 'step' : undefined}
              disabled={i > c.furthest}
              onClick={() => move(s.id)}
            >
              <span className="index-num">{pad(i + 1)}</span>
              <span>{s.name[lang === 'it' ? 1 : 0]}</span>
              {c.step === s.id && <i aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ol>
      <div className="rail-source">
        <button className="book-reference" onClick={onCredits}>
          {art.cover && <img src={art.cover} alt="" />}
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
export function SectionHeading({ step, lang, t, art }) {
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
    review: ['Archive report', 'Rapporto d’archivio'],
    archive: ['Character archive', 'Archivio personaggi'],
  }[step];
  return (
    <header className={'section-head ' + (step === 'role' ? 'wall-heading' : '')}>
      {step === 'role' && (
        <img className="wall-backdrop" alt="" src={art.hero || './art/street-archive.webp'} />
      )}
      <div className="section-lead">
        <div className="context-line">
          <span className="signal" aria-hidden="true"></span>
          {index >= 0
            ? t('STEP', 'FASE') + ' ' + pad(index + 1) + ' / 08'
            : t('LOCAL STORAGE', 'ARCHIVIO LOCALE')}
        </div>
        <h1 id="view-title" tabIndex="-1">
          {copy[lang === 'it' ? 1 : 0]}
        </h1>
        {copy[2] && <p>{t(copy[2], copy[3])}</p>}
      </div>
    </header>
  );
}
