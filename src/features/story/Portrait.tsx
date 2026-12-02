import { HintTextarea } from '../../components/ControlHint.tsx';
import type { ChangeEvent } from 'react';
import type { StoryScreenProps } from '../../model/story-types.ts';
import { useEffect, useRef, useState } from 'react';
import { portraitPrompt } from '../../story.ts';
import { Action, Field } from './fields.tsx';
import { getPortrait } from './portrait-file.ts';

export function Portrait({
  c,
  lang,
  t,
  update,
  notice,
  portraitUrl,
  roleArt,
}: Omit<StoryScreenProps, 'step'>) {
  const promptRef = useRef<HTMLTextAreaElement>(null),
    pending = useRef(0);
  const [busy, setBusy] = useState(false);
  useEffect(
    () => () => {
      pending.current++;
    },
    [c.id],
  );
  const prompt = portraitPrompt(c, lang);
  const preview = portraitUrl || roleArt;
  const hasPhoto = Boolean(portraitUrl && c.portrait);
  const photoStatus = hasPhoto
    ? t('Photograph on file', 'Fotografia agli atti')
    : t('Role reference', 'Riferimento del ruolo');
  const mediaFormat = c.portrait?.type?.split('/')[1]?.toUpperCase();
  const fileSize = c.portrait
    ? new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(c.portrait.size / 1024) +
      ' KiB'
    : '';
  async function load(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const run = ++pending.current;
    setBusy(true);
    try {
      const portrait = await getPortrait(file);
      if (run === pending.current) update({ portrait });
    } catch {
      if (run === pending.current)
        notice(
          t(
            'Choose a readable JPG, PNG or WebP of up to 8 MiB.',
            'Scegli un JPG, PNG o WebP leggibile fino a 8 MiB.',
          ),
        );
    } finally {
      if (run === pending.current) setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      notice(t('Portrait prompt copied.', 'Prompt per il ritratto copiato.'));
    } catch {
      promptRef.current?.focus();
      promptRef.current?.select();
      notice(
        t(
          'Prompt selected. Use your device’s Copy action.',
          'Prompt selezionato. Usa il comando Copia del dispositivo.',
        ),
      );
    }
  }
  return (
    <article className="photo-workstation" aria-labelledby="forensic-photo-title">
      <header className="photo-heading">
        <h3 id="forensic-photo-title">
          {t('Forensic photo station', 'Postazione fotografica forense')}
        </h3>
        <div className="photo-subject">
          <small>{t('Subject', 'Soggetto')}</small>
          <strong>{c.handle || '—'}</strong>
        </div>
      </header>
      <div className="story-darkroom">
        <section
          className="darkroom-frame"
          aria-label={t('Photograph of the subject', 'Fotografia del soggetto')}
        >
          <figure>
            <div className="film-mat">
              {preview ? (
                <img src={preview} alt={photoStatus} />
              ) : (
                <span>{t('No image', 'Immagine assente')}</span>
              )}
            </div>
            <figcaption className="frame-caption">
              <strong>{photoStatus}</strong>
              {hasPhoto && (
                <span>
                  {mediaFormat} · {fileSize}
                </span>
              )}
            </figcaption>
          </figure>
          <div className="darkroom-upload">
            <Field
              label={
                hasPhoto
                  ? t('Replace photograph', 'Sostituisci la fotografia')
                  : t('Attach subject photograph', 'Acquisisci la fotografia del soggetto')
              }
              id="story-upload"
            >
              <input
                id="story-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                onChange={load}
                aria-describedby="portrait-formats"
              />
            </Field>
            <p id="portrait-formats">
              {t(
                'JPG, PNG or WebP · 8 MiB max. Filed locally and included with the dossier ZIP.',
                'JPG, PNG o WebP · massimo 8 MiB. Archiviata sul dispositivo e inclusa nello ZIP del dossier.',
              )}
            </p>
            {busy && <p role="status">{t('Reading photograph…', 'Acquisizione in corso…')}</p>}
            {hasPhoto && (
              <Action
                id="remove-portrait"
                onClick={() => {
                  pending.current++;
                  setBusy(false);
                  update({ portrait: null });
                }}
              >
                {t('Remove photograph', 'Rimuovi la fotografia')}
              </Action>
            )}
          </div>
        </section>
        <section className="story-box prompt-console">
          <h4>{t('Portrait reconstruction', 'Ricostruzione del ritratto')}</h4>
          <p>
            {t(
              'To create a portrait from the report, copy these instructions into ChatGPT and attach the resulting image to the dossier.',
              'Per ricavare un ritratto dal verbale, copia queste istruzioni in ChatGPT e allega al fascicolo l’immagine ottenuta.',
            )}
          </p>
          {c.portrait && (
            <p>
              {t(
                'Attach the reference photograph yourself when you paste the prompt.',
                'Allega tu la foto di riferimento quando incolli il prompt.',
              )}
            </p>
          )}
          <Field label={t('Prompt for ChatGPT', 'Prompt per ChatGPT')} id="story-prompt">
            <HintTextarea
              id="story-prompt"
              ref={promptRef}
              value={prompt}
              rows={10}
              readOnly
              data-disabled-reason={t(
                'The prompt is generated from the dossier. Edit the dossier to update it.',
                'Il prompt è generato dal dossier. Modifica i dati del dossier per aggiornarlo.',
              )}
            />
          </Field>
          <Action id="copy" onClick={copy}>
            {t('Copy prompt', 'Copia prompt')}
          </Action>
        </section>
      </div>
    </article>
  );
}
