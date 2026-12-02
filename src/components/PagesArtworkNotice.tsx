import { useLayoutEffect, useRef, useState } from 'react';
import { preference, remember } from '../hooks/useDossiers.ts';
import type { Translate } from '../model/types.ts';

const repository = 'https://github.com/MatteoCalvanico/CyberpunkTTRPG';
const dismissalKey = 'pagesArtworkNoticeDismissed';

export function LocalArtworkGuide({ t }: { t: Translate }) {
  const readme = t(
    'README.md#add-illustrations-from-your-own-book',
    'README.it.md#aggiungi-le-illustrazioni-dalla-tua-copia-del-manuale',
  );
  return (
    <>
      <p>
        {t(
          'For copyright reasons, the online edition uses symbols in place of the official Cyberpunk 2020 artwork. To use the original illustrations, download the local version and follow the README to import them from your own PDF of the English v2.01 rulebook.',
          'Per motivi di copyright, la versione online usa simboli al posto dei disegni ufficiali di Cyberpunk 2020. Per usare le illustrazioni originali, scarica la versione locale e segui il README per importarle dalla tua copia PDF del manuale inglese v2.01.',
        )}
      </p>
      <div className="artwork-links">
        <a className="button primary" href={repository + '/archive/refs/heads/main.zip'}>
          {t('Download local version (ZIP)', 'Scarica la versione locale (ZIP)')}
        </a>
        <a href={repository + '/blob/main/' + readme} target="_blank" rel="noreferrer">
          {t('Read the instructions', 'Leggi le istruzioni')}
        </a>
      </div>
    </>
  );
}

export default function PagesArtworkNotice({ t }: { t: Translate }) {
  const [dismissed, setDismissed] = useState(() => preference(dismissalKey) === 'yes');
  const notice = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    notice.current?.showPopover?.();
  }, []);

  if (dismissed) return null;
  function dismiss() {
    remember(dismissalKey, 'yes');
    setDismissed(true);
    document.getElementById('main')?.focus({ preventScroll: true });
  }
  return (
    <section
      ref={notice}
      popover="manual"
      className="artwork-notice"
      aria-labelledby="artwork-notice-title"
    >
      <header className="modal-head">
        <h2 id="artwork-notice-title">{t('Official artwork', 'Illustrazioni ufficiali')}</h2>
        <button type="button" className="x" onClick={dismiss} aria-label={t('Close', 'Chiudi')}>
          ×
        </button>
      </header>
      <LocalArtworkGuide t={t} />
    </section>
  );
}
