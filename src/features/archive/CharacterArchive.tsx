import { HintButton } from '../../components/ControlHint.tsx';
import { unavailable } from '../../components/unavailable.ts';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { roleFor, steps, stepIndex } from '../../model/character.ts';
import { collectionOf, type Collection } from '../../model/library.ts';
import type { Character, Lang, Translate } from '../../model/types.ts';
import type { Artwork } from '../../art/useArtwork.ts';
import { specialRank } from '../../play/advancement.ts';
import Modal from '../../components/Modal.tsx';
import useObjectUrl from '../../hooks/useObjectUrl.ts';
import './archive-pages.css';

interface Actions {
  lang: Lang;
  t: Translate;
  art: Artwork;
  collection: Collection;
  onOpen: (record: Character) => void;
  onExport: (record: Character) => void;
  onMove: (record: Character) => Promise<boolean>;
}
interface LibraryProps extends Actions {
  records: ReadonlyMap<string, Character>;
  onNew: () => void;
  onImport: (file: File) => Promise<boolean>;
  onDelete: (id: string) => Promise<'deleted' | 'conflict' | 'error'>;
}
interface EntryProps extends Actions {
  record: Character;
  dateFormat: Intl.DateTimeFormat;
  onDelete: (record: Character) => void;
}

const pageSize = 24;
function Entry({
  record,
  t,
  lang,
  art,
  collection,
  dateFormat,
  onOpen,
  onMove,
  onExport,
  onDelete,
}: EntryProps) {
  const portrait = useObjectUrl(record.portrait);
  const title = record.handle.trim() || t('Untitled character', 'Personaggio senza nome');
  const role = roleFor(record.role);
  const l = lang === 'it' ? 1 : 0;
  const isDraft = collection === 'drafts',
    isActive = collection === 'roster';
  const date = isActive || !record.retiredAt ? record.updatedAt : record.retiredAt;
  return (
    <article className="archive-entry">
      {(portrait || role) && (
        <img
          className="record-photo"
          src={portrait || art.role(record.role)}
          srcSet={portrait ? undefined : art.posterSrcSet(record.role)}
          sizes="54px"
          width={54}
          height={68}
          loading="lazy"
          alt=""
        />
      )}
      <div className="record-info">
        <small>{role?.name[l] || t('Role pending', 'Ruolo da scegliere')}</small>
        <h3>
          <button onClick={() => onOpen(record)}>{title}</button>
        </h3>
        {isDraft ? (
          <p>
            {t('Draft', 'Bozza')} · {stepIndex(record.step) + 1}/8 ·{' '}
            {steps[stepIndex(record.step)]?.name[l]}
          </p>
        ) : (
          <p>
            {role && (
              <>
                {role.special[l]} <b>+{specialRank(record)}</b> ·{' '}
              </>
            )}
            {record.session?.campaign || t('No campaign assigned', 'Nessuna campagna assegnata')}
          </p>
        )}
        <p className="entry-date">
          {collection === 'archive' ? t('Retired', 'Ritirato') : t('Updated', 'Aggiornato')}{' '}
          {dateFormat.format(new Date(date))}
        </p>
      </div>
      <div className="entry-buttons">
        <button className="entry-open" onClick={() => onOpen(record)}>
          {isDraft
            ? t('Resume', 'Riprendi')
            : isActive
              ? t('Play', 'Gioca')
              : t('View record', 'Consulta')}
        </button>
        {!isDraft && (
          <button onClick={() => void onMove(record)}>
            {isActive ? t('Retire', 'Ritira') : t('Restore to roster', 'Ripristina nel roster')}
          </button>
        )}
        <button
          onClick={() => onExport(record)}
          aria-label={t('Export ZIP', 'Esporta ZIP') + ' · ' + title}
        >
          ZIP ↓
        </button>
        {!isActive && <button onClick={() => onDelete(record)}>{t('Delete', 'Elimina')}</button>}
      </div>
    </article>
  );
}
export default function CharacterArchive({
  records,
  t,
  lang,
  art,
  collection,
  onOpen,
  onNew,
  onImport,
  onExport,
  onDelete,
  onMove,
}: LibraryProps) {
  const [query, setQuery] = useState('');
  const [doomed, setDoomed] = useState<Character | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(0);
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }), [lang]);
  const index = useMemo(
    () =>
      [...records.values()]
        .filter((r) => collectionOf(r) === collection)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((record) => ({
          record,
          search: [
            record.handle,
            roleFor(record.role)?.name[lang === 'it' ? 1 : 0],
            record.session?.campaign,
          ]
            .filter(Boolean)
            .join(' ')
            .toLocaleLowerCase(lang),
        })),
    [records, lang, collection],
  );
  const needle = query.trim().toLocaleLowerCase(lang);
  const matches = useMemo(
    () => (needle ? index.filter((row) => row.search.includes(needle)) : index),
    [index, needle],
  );
  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const activePage = Math.min(page, lastPage),
    start = activePage * pageSize,
    end = Math.min(matches.length, start + pageSize);
  function search(text: string) {
    setQuery(text);
    setPage(0);
  }
  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const value = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!value) return;
    setBusy(true);
    try {
      if (await onImport(value)) search('');
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!doomed) return;
    setBusy(true);
    try {
      if ((await onDelete(doomed.id)) !== 'error') setDoomed(null);
    } finally {
      setBusy(false);
    }
  }
  const empty =
    collection === 'archive'
      ? t(
          'No retired characters. Retire a character from the roster to keep their last sheet here.',
          'Nessun personaggio ritirato. Ritira un personaggio dal roster per conservarne qui l’ultima scheda.',
        )
      : collection === 'drafts'
        ? t('No unfinished characters.', 'Nessun personaggio in creazione.')
        : t(
            'Your roster is empty. Finish a draft, create a character or import a dossier to play.',
            'Il roster è vuoto. Completa una bozza, crea un personaggio o importa un dossier per giocare.',
          );
  return (
    <section className="library">
      <div className="archive-actions">
        <label className="archive-filter">
          {t('Find a dossier', 'Cerca un dossier')}
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder={t('Name, role or campaign', 'Nome, ruolo o campagna')}
          />
        </label>
        <div className="library-tools">
          {collection !== 'archive' && (
            <a className="button secondary" href={collection === 'drafts' ? '#roster' : '#drafts'}>
              {collection === 'drafts' ? 'Roster' : t('Drafts', 'Bozze')}
            </a>
          )}
          <HintButton
            className="button secondary"
            onClick={() => file.current?.click()}
            {...unavailable(
              busy &&
                t(
                  'Wait for the current archive operation to finish.',
                  'Attendi il completamento dell’operazione in archivio.',
                ),
            )}
          >
            {t('Import ZIP', 'Importa ZIP')}
          </HintButton>
          {collection !== 'archive' && (
            <button className="button primary" onClick={onNew}>
              + {t('New character', 'Nuovo personaggio')}
            </button>
          )}
        </div>
      </div>
      <input
        type="file"
        ref={file}
        data-import-file
        accept=".zip,application/zip"
        hidden
        onChange={importFile}
      />
      {lastPage > 0 && (
        <div
          className="archive-pages"
          role="group"
          aria-label={t('Dossier pages', 'Pagine dei dossier')}
        >
          <HintButton
            type="button"
            className="button secondary"
            {...unavailable(
              activePage === 0 &&
                t('This is the first page of dossiers.', 'Questa è la prima pagina dei dossier.'),
            )}
            onClick={() => setPage(activePage - 1)}
            aria-label={t('Previous dossiers', 'Dossier precedenti')}
          >
            ←
          </HintButton>
          <span aria-live="polite">
            {start + 1}–{end} / {matches.length}
          </span>
          <HintButton
            type="button"
            className="button secondary"
            {...unavailable(
              activePage === lastPage &&
                t('This is the last page of dossiers.', 'Questa è l’ultima pagina dei dossier.'),
            )}
            onClick={() => setPage(activePage + 1)}
            aria-label={t('Next dossiers', 'Dossier successivi')}
          >
            →
          </HintButton>
        </div>
      )}
      <div className="archive-list">
        {matches.slice(start, end).map(({ record }) => (
          <Entry
            key={record.id}
            {...{ record, collection, t, lang, art, onOpen, onMove, onExport, dateFormat }}
            onDelete={setDoomed}
          />
        ))}
        {!matches.length && (
          <p className="empty">
            {needle ? t('No matching dossiers.', 'Nessun dossier corrispondente.') : empty}
          </p>
        )}
      </div>
      {doomed && (
        <Modal
          t={t}
          title={t('Delete local dossier?', 'Eliminare il dossier locale?')}
          onClose={() => setDoomed(null)}
        >
          <p>
            {doomed.handle || t('Untitled character', 'Personaggio senza nome')} ·{' '}
            {t(
              'Previously exported ZIPs remain available.',
              'Gli ZIP già esportati restano disponibili.',
            )}
          </p>
          <div className="actions">
            <button onClick={() => setDoomed(null)}>{t('Cancel', 'Annulla')}</button>
            <HintButton
              {...unavailable(
                busy &&
                  t(
                    'Wait for the current archive operation to finish.',
                    'Attendi il completamento dell’operazione in archivio.',
                  ),
              )}
              className="button danger"
              onClick={confirm}
            >
              {t('Delete', 'Elimina')}
            </HintButton>
          </div>
        </Modal>
      )}
    </section>
  );
}
