import type { ChangeEvent } from 'react';
import type { StoryScreenProps } from '../../model/story-types.ts';

type IdentityField = 'handle' | 'realName' | 'pronouns' | 'appearance' | 'demeanor';
import { roles } from '../../rules-data.ts';
import { local, roll } from '../../story.ts';
import { Field, Action } from './fields.tsx';

export function Identity({
  c,
  lang,
  t,
  update,
  notice,
  portraitUrl,
  roleArt,
}: Omit<StoryScreenProps, 'step'>) {
  const role = roles.find((r) => r.id === c.role),
    pic = portraitUrl || roleArt;
  function rollAge() {
    const a = roll(6),
      b = roll(6);
    update({ age: 16 + a + b });
    notice('2D6 + 16 = ' + a + ' + ' + b + ' + 16 = ' + (16 + a + b));
  }
  function field(
    key: IdentityField,
    title: string,
    options: { wide?: boolean; area?: boolean; hint?: string } = {},
  ) {
    const id = 'story-' + key;
    const props = {
      id,
      value: c[key] || '',
      placeholder: options.hint,
      onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        update({ [key]: e.target.value }),
    };
    return (
      <Field label={title} id={id} wide={options.wide}>
        {options.area ? (
          <textarea {...props} rows={3} />
        ) : (
          <input type="text" maxLength={key === 'handle' ? 512 : undefined} {...props} />
        )}
      </Field>
    );
  }
  const photoLabel = portraitUrl
    ? t('Photograph on file', 'Fotografia agli atti')
    : t('Role reference', 'Riferimento del ruolo');
  return (
    <article className="identity-report" aria-labelledby="identity-report-title">
      <header className="report-letterhead">
        <h3 id="identity-report-title">
          {t('Identification report', 'Verbale d’identificazione')}
        </h3>
        {role && (
          <div>
            <small>{t('Role', 'Ruolo')}</small>
            <strong>{local(role.name, lang)}</strong>
          </div>
        )}
      </header>
      <div className="report-identity">
        <figure className="report-exhibit">
          <div className="exhibit-mount">
            {pic ? <img src={pic} alt={photoLabel} /> : <span>—</span>}
          </div>
          <figcaption>{photoLabel}</figcaption>
        </figure>
        <fieldset className="report-section">
          <legend>{t('Subject details', 'Generalità del soggetto')}</legend>
          <div className="story-fields">
            {field('handle', t('Street name', 'Nome di strada'), {
              hint: t('e.g. Longwave', 'es. Onda Lunga'),
            })}
            {field('realName', t('Legal name (optional)', 'Nome anagrafico (facoltativo)'))}
            <div className="story-field">
              <label htmlFor="story-age">{t('Age', 'Età')}</label>
              <div className="story-age">
                <input
                  id="story-age"
                  type="number"
                  min="16"
                  step="1"
                  inputMode="numeric"
                  value={c.age ?? ''}
                  onChange={(e) =>
                    update({
                      age:
                        e.target.value !== '' && Number.isSafeInteger(e.target.valueAsNumber)
                          ? e.target.valueAsNumber
                          : null,
                    })
                  }
                />
                <Action id="age" onClick={rollAge}>
                  {t('Roll 2D6 + 16', 'Tira 2D6 + 16')}
                </Action>
              </div>
            </div>
            {field('pronouns', t('Pronouns (optional)', 'Pronomi (facoltativi)'))}
          </div>
        </fieldset>
      </div>
      <fieldset className="report-section report-notes">
        <legend>{t('Identifying observations', 'Elementi per il riconoscimento')}</legend>
        <div className="story-fields">
          {field(
            'appearance',
            t(
              'Description & distinguishing marks (optional)',
              'Fisionomia e segni particolari (facoltativi)',
            ),
            {
              area: true,
              wide: true,
              hint: t(
                'Build, complexion, scars, a detail a witness would remember…',
                'Corporatura, carnagione, cicatrici, un dettaglio che resterebbe impresso a un testimone…',
              ),
            },
          )}
          {field(
            'demeanor',
            t('Posture and manner (optional)', 'Postura e portamento (facoltativi)'),
            { wide: true, hint: t('How do they enter a room?', 'Come entra in una stanza?') },
          )}
        </div>
      </fieldset>
    </article>
  );
}
