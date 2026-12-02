import { useState } from 'react';
import { roles, skills } from '../../rules-data.js';
import Modal from '../../components/Modal.jsx';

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
export default function RoleWall({ c, lang, t, update, art }) {
  const [open, setOpen] = useState('');
  const language = lang === 'it' ? 1 : 0;
  const detail = roles.find((role) => role.id === open);
  function select(role) {
    update({ role: role.id });
    setOpen('');
  }
  return (
    <>
      <div className="poster-wall">
        {order.map((id) => {
          const role = roles.find((r) => r.id === id);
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
                <img src={art.role(id)} alt="" loading={order.indexOf(id) < 4 ? 'eager' : 'lazy'} />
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
              <button className="button primary" onClick={() => select(detail)}>
                {t('Choose', 'Scegli')} {detail.name[language]}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
