import { useState, useRef } from 'react';
import Modal from '../../components/Modal.jsx';
import useObjectUrl from '../../hooks/useObjectUrl.js';
import { roleFor } from '../../model/character.js';
function Entry({ record, t, lang, art, onOpen, onExport, onDelete }) {
  const portrait = useObjectUrl(record.portrait);
  const title = record.handle.trim() || t('Untitled character', 'Personaggio senza nome');
  const role = roleFor(record.role);
  return (
    <article className="archive-entry">
      {(portrait || role) && (
        <img className="record-photo" src={portrait || art.role(role.id)} alt="" />
      )}
      <div className="record-info">
        <small>{record.finished ? t('Filed', 'Archiviato') : t('Draft', 'Bozza')}</small>
        <h3>
          <button onClick={() => onOpen(record)}>{title}</button>
        </h3>
        <p>
          {role?.name[lang === 'it' ? 1 : 0] || t('Role pending', 'Ruolo da scegliere')} ·{' '}
          {new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(
            new Date(record.updatedAt),
          )}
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
}) {
  const [query, setQuery] = useState('');
  const [doomed, setDoomed] = useState(null);
  const [busy, setBusy] = useState(false);
  const file = useRef(null);
  const matches = [...records.values()]
    .filter((r) =>
      (r.handle + ' ' + (roleFor(r.role)?.name[lang === 'it' ? 1 : 0] || ''))
        .toLocaleLowerCase(lang)
        .includes(query.trim().toLocaleLowerCase(lang)),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  async function importFile(e) {
    const value = e.target.files[0];
    e.target.value = '';
    if (!value) return;
    setBusy(true);
    try {
      if (await onImport(value)) setQuery('');
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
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
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Name or role', 'Nome o ruolo')}
          />
        </label>
        <div>
          <button className="button secondary" onClick={() => file.current.click()} disabled={busy}>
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
      <div className="archive-list">
        {matches.map((r) => (
          <Entry
            key={r.id}
            record={r}
            {...{ t, lang, art, onOpen, onExport }}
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
