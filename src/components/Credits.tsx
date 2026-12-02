import type { Artwork } from '../art/useArtwork.ts';
import type { Translate } from '../model/types.ts';
import Modal from './Modal.tsx';
import { LocalArtworkGuide } from './PagesArtworkNotice.tsx';
export default function Credits({
  art,
  t,
  onClose,
}: {
  art: Artwork;
  t: Translate;
  onClose: () => void;
}) {
  return (
    <Modal
      title={t('Sources & artwork', 'Fonti e immagini')}
      {...{ t, onClose }}
      className="credits"
    >
      <div className="book-credit">
        {art.cover && (
          <img
            src={art.cover}
            srcSet={art.coverSrcSet}
            sizes="(max-width: 515px) 64px, 90px"
            alt={t('Core book cover', 'Copertina del manuale')}
          />
        )}
        <div>
          <h3>Cyberpunk 2020 · 2.01</h3>
          <p>
            {t(
              'Rules and page references follow the English second edition.',
              'Regole e riferimenti di pagina seguono la seconda edizione inglese.',
            )}
          </p>
          {art.cover && (
            <p>
              {t(
                'Book plates displayed from the local art collection. The Techie and Medtechie illustrations come from their shared chapter.',
                'Le tavole provengono dalla raccolta locale del manuale. Le illustrazioni di Tecnico e Medico sono tratte dal capitolo comune.',
              )}
            </p>
          )}
        </div>
      </div>
      {import.meta.env.VITE_GITHUB_PAGES === 'true' && <LocalArtworkGuide t={t} />}
      <p>
        <a href="./art/CREDITS.txt" target="_blank" rel="noreferrer">
          {t('Item and role symbols · artist credits', 'Simboli di articoli e ruoli · autori')}
        </a>
      </p>
      <p>
        <a href="./art/PHOTO.txt" target="_blank" rel="noreferrer">
          {t('Archive photograph · source', 'Fotografia d’archivio · fonte')}
        </a>
      </p>
      <p>
        <a
          href="https://www.naturalearthdata.com/about/terms-of-use/"
          target="_blank"
          rel="noreferrer"
        >
          Natural Earth · {t('Atlas coastlines', 'Coste dell’atlante')}
        </a>
      </p>
      <p>
        <a
          href="https://rtalsoriangames.com/homebrew-content-policy/"
          target="_blank"
          rel="noreferrer"
        >
          R. Talsorian Games · Homebrew Content Policy
        </a>
      </p>
      <p className="legal" lang="en">
        This character builder is unofficial content provided under the Homebrew Content Policy of
        R. Talsorian Games and is not approved or endorsed by RTG. This content references materials
        that are the property of R. Talsorian Games and its licensees.
      </p>
    </Modal>
  );
}
