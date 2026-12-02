import type { Lang, Translate } from '../../model/types.ts';
import { useContext, useState } from 'react';
import { BookReferences, localFile } from '../../art/useArtwork.ts';
import { itemDescriptions } from '../../data/itemDescriptions.ts';
import './item-description.css';

export function ItemDescription({
  itemKey,
  lang,
  t,
}: {
  itemKey: string;
  lang: Lang;
  t: Translate;
}) {
  const sources = useContext(BookReferences);
  const [expanded, setExpanded] = useState(false);
  const entry = itemDescriptions[itemKey];
  if (!entry) return null;
  const images = (sources[itemKey] || []).filter(({ file }) => localFile(file));
  return (
    <section className="item-book-reference">
      {entry.hasProse ? (
        <p>{entry.text[lang === 'it' ? 1 : 0]}</p>
      ) : (
        <p>
          {t(
            'The core book lists this item in a table or model sheet.',
            'Il manuale presenta questo articolo in una tabella o scheda tecnica.',
          )}
        </p>
      )}
      <p className="book-citation">
        {entry.hasProse
          ? t('Summary of the English core rulebook', 'Sintesi dal manuale base inglese')
          : t('English core rulebook', 'Manuale base inglese')}
        {' · 2.01 · '}
        {entry.pages.length > 1 ? 'pp.' : 'p.'} {entry.pages.join(', ')}
      </p>
      {images.length > 0 && (
        <details onToggle={(event) => setExpanded(event.currentTarget.open)}>
          <summary>{t('Read the original entry', 'Leggi la voce originale')}</summary>
          {expanded &&
            images.map(({ page, file }) => (
              <figure key={file}>
                <a
                  href={localFile(file)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={
                    t('Enlarge original entry', 'Ingrandisci la voce originale') + ' · p. ' + page
                  }
                >
                  <img
                    src={localFile(file)}
                    alt={t('English rulebook entry', 'Voce del manuale inglese') + ' · p. ' + page}
                  />
                </a>
                <figcaption>
                  {t('Original in English', 'Originale inglese')} · p. {page}
                  <a href={localFile(file)} target="_blank" rel="noreferrer">
                    {t('Enlarge', 'Ingrandisci')} ↗
                  </a>
                </figcaption>
              </figure>
            ))}
        </details>
      )}
    </section>
  );
}
