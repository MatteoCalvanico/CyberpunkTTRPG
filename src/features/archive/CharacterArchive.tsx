import type { ChangeEvent } from 'react';
import type { Artwork } from '../../art/useArtwork.ts';
import type { Character, Translate, Lang } from '../../model/types.ts';
import { useState, useRef, useMemo } from 'react';
import Modal from '../../components/Modal.tsx';
import useObjectUrl from '../../hooks/useObjectUrl.ts';
import { roleFor } from '../../model/character.ts';
import './archive-pages.css';

interface ArchiveActions {
  t: Translate;
  lang: Lang;
  art: Artwork;
  onOpen: (record: Character) => void;
  onExport: (record: Character) => void;
}
interface ArchiveProps extends ArchiveActions {
  records: ReadonlyMap<string, Character>;
  onNew: () => void;
  onImport: (file: File) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}
interface EntryProps extends ArchiveActions {
  record: Character;
  dateFormat: Intl.DateTimeFormat;
  onDelete: (record: Character) => void;
}

const pageSize = 24;
function Entry({ record, t, lang, art, onOpen, onExport, onDelete, dateFormat }: EntryProps) {
  const portrait = useObjectUrl(record.portrait);
  const title = record.handle.trim() || t('Untitled character', 'Personaggio senza nome');
  const role = roleFor(record.role);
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
          alt=""
          loading="lazy"
        />
      )}
      <div className="record-info">
        <small>{record.finished ? t('Filed', 'Archiviato') : t('Draft', 'Bozza')}</small>
        <h3>
          <button onClick={() => onOpen(record)}>{title}</button>
        </h3>
        <p>
          {role?.name[lang === 'it' ? 1 : 0] || t('Role pending', 'Ruolo da scegliere')} ·{' '}
          {dateFormat.format(new Date(record.updatedAt))}
        </p>
      </div>
      <div className="entry-buttons">
        <button onClick={() => onOpen(record)}>{t('Open', 'Apri')}</button>
        <button onClick={() => onExport(record)}>ZIP ↓</button>
        <button onClick={() => onDelete(record)}>{t('Delete', 'Elimina')}</button>
      </div>
    </article>
  );
}
export default function CharacterArchive({
  records,
  t,
  lang,
  art,
  onOpen,
  onNew,
  onImport,
  onExport,
  onDelete,
}: ArchiveProps) {
  const [query, setQuery] = useState('');
  const [doomed, setDoomed] = useState<Character | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(0);
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }), [lang]);
  const index = useMemo(
    () =>
      [...records.values()]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((record) => ({
          record,
          search: (
            record.handle +
            ' ' +
            (roleFor(record.role)?.name[lang === 'it' ? 1 : 0] || '')
          ).toLocaleLowerCase(lang),
        })),
    [records, lang],
  );
  const needle = query.trim().toLocaleLowerCase(lang);
  const matches = useMemo(
    () => (needle ? index.filter((row) => row.search.includes(needle)) : index),
    [index, needle],
  );
  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const activePage = Math.min(page, lastPage);
  const start = activePage * pageSize;
  const end = Math.min(matches.length, start + pageSize);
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
      await onDelete(doomed.id);
      setDoomed(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="library">
      <div className="archive-actions">
        <label className="archive-filter">
          {t('Find a dossier', 'Cerca un dossier')}
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder={t('Name or role', 'Nome o ruolo')}
          />
        </label>
        <div>
          <button
            className="button secondary"
            onClick={() => file.current?.click()}
            disabled={busy}
          >
            {t('Import ZIP', 'Importa ZIP')}
          </button>{' '}
          <button className="button primary" onClick={onNew}>
            + {t('New character', 'Nuovo personaggio')}
          </button>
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
          aria-label={t('Archive pages', 'Pagine dell’archivio')}
        >
          <button
            type="button"
            className="button secondary"
            disabled={activePage === 0}
            onClick={() => setPage(activePage - 1)}
            aria-label={t('Previous dossiers', 'Dossier precedenti')}
          >
            ←
          </button>
          <span aria-live="polite">
            {start + 1}–{end} / {matches.length}
          </span>
          <button
            type="button"
            className="button secondary"
            disabled={activePage === lastPage}
            onClick={() => setPage(activePage + 1)}
            aria-label={t('Next dossiers', 'Dossier successivi')}
          >
            →
          </button>
        </div>
      )}
      <div className="archive-list">
        {matches.slice(start, end).map(({ record: r }) => (
          <Entry
            key={r.id}
            record={r}
            {...{ t, lang, art, onOpen, onExport, dateFormat }}
            onDelete={setDoomed}
          />
        ))}
        {!matches.length && (
          <p className="empty">
            {records.size
              ? t('No matching dossiers.', 'Nessun dossier corrispondente.')
              : t(
                  'No dossiers yet. Create a character or import a ZIP.',
                  'Archivio vuoto. Crea un personaggio o importa uno ZIP.',
                )}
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
            <button disabled={busy} className="button danger" onClick={confirm}>
              {t('Delete', 'Elimina')}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
