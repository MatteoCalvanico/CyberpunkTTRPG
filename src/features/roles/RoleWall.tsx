import type { BuilderProps } from '../../model/types.ts';
import type { Artwork } from '../../art/useArtwork.ts';
import { useState } from 'react';
import { roles, skills } from '../../rules-data.ts';
import Modal from '../../components/Modal.tsx';

const order = [
  'solo',
  'netrunner',
  'rockerboy',
  'techie',
  'fixer',
  'nomad',
  'media',
  'medtechie',
  'cop',
  'corporate',
];
export default function RoleWall({ c, lang, t, update, art }: BuilderProps & { art: Artwork }) {
  const [open, setOpen] = useState('');
  const language = lang === 'it' ? 1 : 0;
  const detail = roles.find((role) => role.id === open);
  function select(id: string) {
    update({ role: id });
    setOpen('');
  }
  return (
    <>
      <div className="poster-wall">
        {order.map((id, index) => {
          const role = roles.find((r) => r.id === id);
          if (!role) return null;
          const mobileSources = art.posterSrcSet(id, 384);
          return (
            <button
              key={id}
              type="button"
              className={'poster' + (id === c.role ? ' is-picked' : '')}
              data-role-poster={id}
              aria-haspopup="dialog"
              aria-label={
                role.name[language] + (id === c.role ? t(', selected', ', selezionato') : '')
              }
              onClick={() => setOpen(id)}
            >
              <span className={'poster-art ' + (art.hasPlate(id) ? 'printed' : 'symbol')}>
                {art.ready && (
                  <picture>
                    {mobileSources && (
                      <source
                        media="(max-width: 515px)"
                        srcSet={mobileSources}
                        sizes="calc(50vw - 31px)"
                      />
                    )}
                    <img
                      src={art.role(id)}
                      srcSet={art.posterSrcSet(id)}
                      sizes="(max-width: 515px) calc(50vw - 31px), (max-width: 750px) calc(33.34vw - 29px), (max-width: 1050px) calc(33.34vw - 95px), (max-width: 1580px) 17.5vw, 276px"
                      alt=""
                      loading={index < 2 ? 'eager' : 'lazy'}
                      fetchPriority="low"
                      decoding="async"
                    />
                  </picture>
                )}
                {id === c.role && <span className="picked">{t('Selected', 'Scelto')} ✓</span>}
              </span>
              <span className="poster-type">
                <strong>{role.name[language]}</strong>
                <span>{role.special[language]}</span>
                <span className="poster-plus" aria-hidden="true">
                  +
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {detail && (
        <Modal
          title={detail.name[language]}
          onClose={() => setOpen('')}
          className="role-modal"
          t={t}
        >
          <div className="role-detail">
            <div className={'detail-art ' + (art.hasPlate(open) ? 'printed' : 'symbol')}>
              <img src={art.role(open)} alt="" />
            </div>
            <div className="detail-copy">
              <p className="role-description">{detail.desc[language]}</p>
              <h3>{t('Special ability', 'Abilità speciale')}</h3>
              <p className="special">{detail.special[language]}</p>
              <h3>{t('Career skills', 'Abilità di carriera')}</h3>
              <ul>
                {detail.career.map((id) => (
                  <li key={id}>{skills[id]?.label[language] || id}</li>
                ))}
              </ul>
              {detail.id === 'techie' && (
                <p>
                  {t(
                    'Choose three additional technical specialties.',
                    'Scegli altre tre specializzazioni tecniche.',
                  )}
                </p>
              )}
              {art.page(open) && (
                <small>
                  {t('Core rulebook', 'Manuale base')} · p. {art.page(open)}
                </small>
              )}
              <button className="button primary" onClick={() => select(detail.id)}>
                {t('Choose', 'Scegli')} {detail.name[language]}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
