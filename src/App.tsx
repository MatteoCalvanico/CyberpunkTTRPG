import type { Character, Lang, StepId, Translate } from './model/types.ts';
import type { LifeNav } from './model/story-types.ts';
type View = 'builder' | 'archive';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  steps,
  stepIndex,
  stepIssues,
  firstIssue,
  archiveError,
  roleFor,
} from './model/character.ts';
import { advanceLife } from './story.ts';
import { useDossiers, preference, remember } from './hooks/useDossiers.ts';
import useObjectUrl from './hooks/useObjectUrl.ts';
import useArtwork, { BookReferences } from './art/useArtwork.ts';
import { WorkspaceHeader, Sidebar, SectionHeading } from './components/Workspace.tsx';
import Credits from './components/Credits.tsx';
import RoleWall from './features/roles/RoleWall.tsx';
import CharacterArchive from './features/archive/CharacterArchive.tsx';
const RulesStep = lazy(() => import('./features/rules/RulesStep.tsx'));
const StoryStep = lazy(() => import('./features/story/StoryStep.tsx'));
const FinalReport = lazy(() => import('./features/review/FinalReport.tsx'));

const startNav = (): LifeNav => ({ section: 'style', year: 17 });
const route = (): View => (location.hash === '#archive' ? 'archive' : 'builder');
export default function App() {
  const [lang, setLang] = useState<Lang>(() => (preference('language') === 'it' ? 'it' : 'en'));
  const t: Translate = (en, it) => (lang === 'it' ? it : en);
  const store = useDossiers(lang),
    c = store.active;
  const art = useArtwork();
  const portraitUrl = useObjectUrl(c?.portrait);
  const [view, setView] = useState(route);
  const [lifeNav, setLifeNav] = useState(startNav);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [credits, setCredits] = useState(false);
  const alert = useRef<HTMLDivElement>(null);
  const pendingFinish = useRef<symbol | null>(null);
  useEffect(() => {
    function sync() {
      pendingFinish.current = null;
      setView(route());
      setErrors([]);
    }
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      (view === 'archive'
        ? t('Character archive', 'Archivio personaggi')
        : t('Character builder', 'Creatore di personaggi')) + ' · Cyberpunk 2020';
  }, [lang, view]);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(''), 5000);
    return () => clearTimeout(id);
  }, [message]);
  useEffect(() => {
    if (errors.length) alert.current?.focus();
  }, [errors]);
  function changeLanguage(language: Lang) {
    remember('language', language);
    setLang(language);
    setErrors([]);
    setMessage('');
  }
  function go(next: View) {
    pendingFinish.current = null;
    setErrors([]);
    setView(next);
    if (location.hash !== '#' + next) location.hash = next;
    window.scrollTo(0, 0);
  }
  function update(fields: Partial<Character>) {
    if (!fields.finished) pendingFinish.current = null;
    setErrors([]);
    return store.update(fields);
  }
  function move(key: StepId) {
    if (!c) return;
    pendingFinish.current = null;
    update({ step: key, furthest: Math.max(c.furthest, stepIndex(key)) });
    requestAnimationFrame(() => {
      document.getElementById('view-title')?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }
  async function next() {
    if (!c) return;
    if (c.step === 'review') {
      const problem = firstIssue(c, lang);
      if (problem) {
        move(problem.step);
        setErrors(problem.issues);
        return;
      }
      const token = Symbol();
      pendingFinish.current = token;
      if ((await update({ finished: true })) && pendingFinish.current === token) go('archive');
      return;
    }
    if (c.step === 'life') {
      const progress = advanceLife(c, lang, lifeNav);
      setLifeNav(progress.nav);
      if (!progress.done) {
        setErrors(progress.issues);
        return;
      }
    }
    const issues = stepIssues(c.step, c, lang);
    if (issues.length) {
      setErrors(issues);
      return;
    }
    move(steps[stepIndex(c.step) + 1].id);
  }
  async function perform(task: () => Promise<unknown>, success?: string) {
    try {
      await task();
      if (success) setMessage(success);
      return true;
    } catch (err) {
      setMessage(archiveError(err instanceof Error && 'code' in err ? err.code : undefined, t));
      return false;
    }
  }
  const exportRecord = (record: Character) => perform(() => store.download(record));
  if (!c)
    return (
      <p className="loading">{t('Opening local dossiers…', 'Apertura dei dossier locali…')}</p>
    );
  const shared = { c, lang, t, step: c.step, update, notice: setMessage };
  let body;
  if (c.step === 'role') body = <RoleWall {...shared} art={art} />;
  else if (['identity', 'life', 'portrait'].includes(c.step))
    body = (
      <StoryStep
        key={c.id + ':' + c.step}
        {...shared}
        {...{ lifeNav, setLifeNav, portraitUrl }}
        roleArt={art.role(c.role)}
      />
    );
  else if (c.step === 'review')
    body = <FinalReport {...shared} {...{ art, portraitUrl }} onExport={() => exportRecord(c)} />;
  else body = <RulesStep key={c.id + ':' + c.step} {...shared} itemArt={art.item} />;
  const selected = roleFor(c.role);
  return (
    <BookReferences.Provider value={art.references}>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        {t('Skip to content', 'Vai al contenuto')}
      </a>
      <WorkspaceHeader {...{ lang, t, view, art }} onView={go} onLanguage={changeLanguage} />
      {view === 'builder' ? (
        <div className="workspace">
          <Sidebar
            {...{ c, lang, t, art }}
            saveState={store.saveState}
            onStep={move}
            onCredits={() => setCredits(true)}
            onExport={() => exportRecord(c)}
          />
          <main id="main" tabIndex={-1}>
            <SectionHeading {...{ lang, t, art }} step={c.step} />
            {errors.length > 0 && (
              <div className="errors" ref={alert} tabIndex={-1} role="alert">
                <ul>
                  {errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className={'step-content content-' + c.step}>
              <Suspense
                fallback={<p role="status">{t('Opening section…', 'Apertura della sezione…')}</p>}
              >
                {body}
              </Suspense>
            </div>
            <div className="wizard-controls">
              {stepIndex(c.step) > 0 ? (
                <button
                  className="button secondary"
                  onClick={() => move(steps[stepIndex(c.step) - 1].id)}
                >
                  {t('Back', 'Indietro')}
                </button>
              ) : (
                <span>
                  {selected
                    ? t('Selected', 'Selezionato') + ' / ' + selected.name[lang === 'it' ? 1 : 0]
                    : t('No role selected', 'Nessun ruolo selezionato')}
                </span>
              )}
              <button className="button primary" data-next onClick={next}>
                {c.step === 'review'
                  ? t('File dossier', 'Archivia dossier')
                  : t('Continue', 'Continua')}
              </button>
            </div>
          </main>
        </div>
      ) : (
        <main id="main" tabIndex={-1} className="archive-page">
          <SectionHeading {...{ lang, t, art }} step="archive" />
          <CharacterArchive
            {...{ lang, t, art }}
            records={store.records}
            onNew={() => {
              store.create();
              setLifeNav(startNav());
              go('builder');
            }}
            onOpen={(r) => {
              store.open(r);
              setLifeNav(startNav());
              go('builder');
            }}
            onImport={(file) =>
              perform(
                () => store.importDossier(file),
                t('Imported as a new dossier.', 'Importato come nuovo dossier.'),
              )
            }
            onDelete={(id) =>
              perform(() => store.remove(id), t('Dossier deleted.', 'Dossier eliminato.'))
            }
            onExport={exportRecord}
          />
        </main>
      )}
      <footer className="app-foot">
        <span>
          {t(
            'Unofficial game aid for Cyberpunk 2020',
            'Strumento non ufficiale per Cyberpunk 2020',
          )}
        </span>
        <button onClick={() => setCredits(true)}>
          {t('Sources & artwork', 'Fonti e immagini')}
        </button>
      </footer>
      <div className={'toast ' + (message ? 'shown' : '')} role="status">
        {message}
      </div>
      {credits && <Credits {...{ art, t }} onClose={() => setCredits(false)} />}
    </BookReferences.Provider>
  );
}
