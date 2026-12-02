import type { Character, Lang, StepId, Translate } from './model/types.ts';
import type { LifeNav } from './model/story-types.ts';
import { collectionOf, readPage, hashFor, type Page, type Collection } from './model/library.ts';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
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
import { isSaveConflict } from './archive.ts';
import useObjectUrl from './hooks/useObjectUrl.ts';
import useArtwork, { BookReferences } from './art/useArtwork.ts';
import { WorkspaceHeader, Sidebar, SectionHeading } from './components/Workspace.tsx';
import Credits from './components/Credits.tsx';
import PagesArtworkNotice from './components/PagesArtworkNotice.tsx';
import { HintButton } from './components/ControlHint.tsx';
import { unavailable } from './components/unavailable.ts';
import RoleWall from './features/roles/RoleWall.tsx';
const CharacterArchive = lazy(() => import('./features/archive/CharacterArchive.tsx'));
const PlayDesk = lazy(() => import('./features/play/PlayDesk.tsx'));
const RulesStep = lazy(() => import('./features/rules/RulesStep.tsx'));
const StoryStep = lazy(() => import('./features/story/StoryStep.tsx'));
const FinalReport = lazy(() => import('./features/review/FinalReport.tsx'));

const startNav = (): LifeNav => ({ section: 'style', year: 17 });
const route = () => readPage(location.hash);
export default function App() {
  const [lang, setLang] = useState<Lang>(() => (preference('language') === 'it' ? 'it' : 'en'));
  const t: Translate = (en, it) => (lang === 'it' ? it : en);
  const store = useDossiers(lang),
    c = store.active;
  const art = useArtwork();
  const portraitUrl = useObjectUrl(c?.portrait);
  const [page, setPage] = useState(route);
  const view = page.view;
  const [lifeNav, setLifeNav] = useState(startNav);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [credits, setCredits] = useState(false);
  const [reloads, setReloads] = useState(new Map<string, number>());
  const alert = useRef<HTMLDivElement>(null);
  const pendingFinish = useRef<symbol | null>(null);
  useEffect(() => {
    function sync() {
      pendingFinish.current = null;
      setPage(route());
      setErrors([]);
      requestAnimationFrame(() => {
        document.getElementById('main')?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      });
    }
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    const titles = {
      builder: t('Character builder', 'Creatore di personaggi'),
      roster: 'Roster',
      archive: t('Character archive', 'Archivio personaggi'),
      drafts: t('Drafts', 'Bozze'),
      play: t('Play', 'Gioca'),
      record: t('Archived dossier', 'Dossier archiviato'),
    };
    document.title = titles[view] + ' · Cyberpunk 2020';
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
  function go(target: Page | 'builder' | Collection) {
    const next = typeof target === 'string' ? { view: target } : target;
    pendingFinish.current = null;
    setErrors([]);
    setPage(next);
    if (location.hash !== hashFor(next)) location.hash = hashFor(next);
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
  const forward = useMemo(() => {
    if (!c || view !== 'builder') return {};
    if (c.step === 'review') {
      const problem = firstIssue(c, lang);
      return { reason: problem?.issues[0], problem };
    }
    if (c.step === 'life') {
      const life = advanceLife(c, lang, lifeNav);
      const pointsElsewhere =
        life.nav.section !== lifeNav.section || life.nav.year !== lifeNav.year;
      return { life, reason: pointsElsewhere ? undefined : life.issues[0] };
    }
    return { reason: stepIssues(c.step, c, lang)[0] };
  }, [c, view, lang, lifeNav]);
  const nextBlock =
    c?.step === 'review' && store.hasConflict(c.id)
      ? t(
          'Reload the saved dossier before adding it to the roster.',
          'Ricarica il dossier salvato prima di aggiungerlo al roster.',
        )
      : c?.finished
        ? t('Saving the finished character.', 'Salvataggio del personaggio completato in corso.')
        : forward.reason;
  async function next() {
    if (!c || nextBlock) return;
    if (c.step === 'review') {
      const token = Symbol();
      pendingFinish.current = token;
      if ((await update({ finished: true })) && pendingFinish.current === token) {
        store.create();
        go('roster');
      }
      return;
    }
    if (forward.life && !forward.life.done) {
      setLifeNav(forward.life.nav);
      setErrors(forward.life.issues);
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
  const collection = page.view === 'drafts' || page.view === 'archive' ? page.view : 'roster';
  const record = 'id' in page ? store.records.get(page.id) : undefined;
  const headerView =
    view === 'builder' ? 'builder' : view === 'archive' || view === 'record' ? 'archive' : 'roster';
  const loading = <p role="status">{t('Opening section…', 'Apertura della sezione…')}</p>;
  function openRecord(r: Character) {
    const kind = collectionOf(r);
    if (kind === 'drafts') {
      store.open(r);
      setLifeNav(startNav());
      go('builder');
    } else go({ view: kind === 'archive' ? 'record' : 'play', id: r.id, tab: 'sheet' });
  }
  async function moveRecord(r: Character) {
    const retiring = collectionOf(r) === 'roster';
    const ok = await store.retire(r.id, retiring);
    if (ok) {
      go(retiring ? 'archive' : 'roster');
      setMessage(
        retiring
          ? t('Character retired.', 'Personaggio ritirato.')
          : t('Returned to roster.', 'Personaggio di nuovo nel roster.'),
      );
    } else
      setMessage(
        store.hasConflict(r.id)
          ? archiveError('storage_conflict', t)
          : t('Could not save this change.', 'Impossibile salvare la modifica.'),
      );
    return ok;
  }
  async function reloadRecord(id: string) {
    await perform(async () => {
      const currentPage = route();
      const saved = await store.reload(id);
      setReloads((before) => new Map(before).set(id, (before.get(id) ?? 0) + 1));
      setErrors([]);
      setMessage('');
      if ('id' in currentPage && currentPage.id === id) {
        if (!saved) go(currentPage.view === 'record' ? 'archive' : 'roster');
        else if (collectionOf(saved) === 'drafts') openRecord(saved);
        else
          go({
            view: collectionOf(saved) === 'archive' ? 'record' : 'play',
            id,
            tab: currentPage.tab,
          });
      } else if (currentPage.view === 'builder' && c?.id === id) {
        if (saved) openRecord(saved);
        else go('drafts');
      }
    });
  }
  async function removeRecord(id: string) {
    try {
      await store.remove(id);
      setMessage(t('Dossier deleted.', 'Dossier eliminato.'));
      return 'deleted' as const;
    } catch (error) {
      setMessage(
        archiveError(error instanceof Error && 'code' in error ? error.code : undefined, t),
      );
      return isSaveConflict(error) ? ('conflict' as const) : ('error' as const);
    }
  }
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
      <WorkspaceHeader {...{ lang, t, art }} view={headerView} onLanguage={changeLanguage} />
      {import.meta.env.VITE_GITHUB_PAGES === 'true' && <PagesArtworkNotice t={t} />}
      {store.conflictedIds.map((id) => {
        const local = store.records.get(id);
        if (!local) return null;
        return (
          <section className="errors storage-conflict" role="alert" key={id}>
            <strong>{local.handle || t('Untitled character', 'Personaggio senza nome')}</strong>
            <p>
              {t(
                'Another tab changed or deleted this dossier. Export the changes in this tab before reloading the saved dossier.',
                'Un’altra scheda ha modificato o eliminato questo dossier. Esporta le modifiche di questa scheda prima di ricaricare il dossier salvato.',
              )}
            </p>
            <div className="actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => void exportRecord(local)}
              >
                {t('Export local copy', 'Esporta copia locale')}
              </button>
              <button
                type="button"
                className="button secondary"
                onClick={() => void reloadRecord(id)}
              >
                {t('Reload saved dossier', 'Ricarica dossier salvato')}
              </button>
            </div>
          </section>
        );
      })}
      {view === 'builder' ? (
        <div className="workspace">
          <Sidebar
            {...{ c, lang, t, art }}
            saveState={store.saveState(c.id)}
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
            <div className={'step-content content-' + c.step} key={reloads.get(c.id) ?? 0}>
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
              {forward.problem && (
                <button
                  className="button secondary"
                  onClick={() => {
                    if (!forward.problem) return;
                    move(forward.problem.step);
                    setErrors(forward.problem.issues);
                  }}
                >
                  {t('Complete', 'Completa')} ·{' '}
                  {steps[stepIndex(forward.problem.step)].name[lang === 'it' ? 1 : 0]}
                </button>
              )}
              <HintButton
                className="button primary"
                data-next
                onClick={next}
                {...unavailable(nextBlock)}
              >
                {c.step === 'review'
                  ? t('Add to roster', 'Aggiungi al roster')
                  : t('Continue', 'Continua')}
              </HintButton>
            </div>
          </main>
        </div>
      ) : 'id' in page ? (
        <main id="main" tabIndex={-1} className="archive-page play-page">
          {record && collectionOf(record) === (page.view === 'play' ? 'roster' : 'archive') ? (
            <Suspense fallback={loading}>
              <PlayDesk
                key={record.id + ':' + (reloads.get(record.id) ?? 0)}
                c={record}
                {...{ lang, t, art }}
                tab={page.tab}
                readOnly={page.view === 'record'}
                saveState={store.saveState(record.id)}
                update={(fields) => store.updatePlay(record.id, fields)}
                onExport={() => exportRecord(record)}
                onRestore={() => moveRecord(record)}
              />
            </Suspense>
          ) : (
            <section className="empty">
              <h1>{t('Dossier unavailable here', 'Dossier non disponibile in questa sezione')}</h1>
              <a href={record ? '#' + collectionOf(record) : '#roster'}>
                {record && collectionOf(record) === 'archive'
                  ? t('Go to archive', 'Vai all’archivio')
                  : record && collectionOf(record) === 'drafts'
                    ? t('Go to drafts', 'Vai alle bozze')
                    : t('Go to roster', 'Vai al roster')}
              </a>
            </section>
          )}
        </main>
      ) : (
        <main id="main" tabIndex={-1} className="archive-page">
          <SectionHeading {...{ lang, t, art }} step={collection} />
          <Suspense fallback={loading}>
            <CharacterArchive
              key={collection}
              {...{ lang, t, art, collection }}
              records={store.records}
              onNew={() => {
                store.create();
                setLifeNav(startNav());
                go('builder');
              }}
              onOpen={openRecord}
              onMove={moveRecord}
              onImport={(file) =>
                perform(
                  async () => {
                    const r = await store.importDossier(file);
                    go(collectionOf(r));
                  },
                  t('Imported as a new dossier.', 'Importato come nuovo dossier.'),
                )
              }
              onDelete={removeRecord}
              onExport={exportRecord}
            />
          </Suspense>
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
