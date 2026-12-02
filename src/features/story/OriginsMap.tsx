import type { StoryProfile } from '../../model/story-types.ts';
import type { Lang, Translate } from '../../model/types.ts';
import type { OriginZone } from './origins.ts';
import { useState } from 'react';
import { tables } from '../../story-data.ts';
import { local, result } from '../../story.ts';
import { withOrigin, zones } from './origins.ts';

export function OriginsMap({
  profile,
  lang,
  t,
  onChange,
}: {
  profile: StoryProfile;
  lang: Lang;
  t: Translate;
  onChange: (profile: StoryProfile) => void;
}) {
  const [picked, setPicked] = useState<{ id: string; origin: number } | null>(null);
  const selected = profile.origin || 0;
  const defaultZone = zones.find((z) => z.origins.includes(selected));
  const active = picked?.origin === selected ? zones.find((z) => z.id === picked.id) : defaultZone;
  const choose = (origin: number, zone?: OriginZone) => {
    setPicked(zone ? { id: zone.id, origin } : null);
    onChange(withOrigin(profile, origin));
  };
  function pickZone(zone: OriginZone) {
    if (zone.origins.length === 1) choose(zone.origins[0], zone);
    else setPicked({ id: zone.id, origin: selected });
  }
  return (
    <section className="origin-atlas" aria-labelledby="origin-title">
      <div className="story-bar">
        <h4 id="origin-title">{t('Cultural roots', 'Radici culturali')}</h4>
        <small>{t('World atlas', 'Atlante mondiale')}</small>
      </div>
      <div
        className="origin-map"
        role="group"
        aria-label={t('Find a cultural group by area', 'Trova un gruppo culturale per area')}
      >
        <div className="origin-land" aria-hidden="true" />
        <div className="origin-equator" aria-hidden="true">
          0°
        </div>
        {zones.map((zone) => {
          const title = local(zone.name, lang);
          return (
            <button
              key={zone.id}
              id={'origin-zone-' + zone.id}
              type="button"
              className={'origin-pin' + (active?.id === zone.id ? ' is-current' : '')}
              style={{
                left: ((zone.lon + 180) / 360) * 100 + '%',
                top: ((85 - zone.lat) / 145) * 100 + '%',
              }}
              title={title}
              aria-label={title}
              aria-pressed={active?.id === zone.id}
              aria-controls="origin-groups"
              onClick={() => pickZone(zone)}
            >
              <span aria-hidden="true" className="pin-ring" />
              <span aria-hidden="true" className="pin-code">
                {zone.short}
              </span>
            </button>
          );
        })}
        <small className="origin-source">Natural Earth · 1:110m</small>
      </div>
      <div className="origin-selection">
        <div id="origin-groups" className="origin-groups" aria-live="polite">
          {active ? (
            <>
              <div className="origin-zone-name">{local(active.name, lang)}</div>
              <div className="origin-chips">
                {active.origins.map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={selected === n}
                    onClick={() => choose(n, active)}
                  >
                    {result('origin', n, lang)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p>
              {t(
                'Select a map marker to see nearby cultural groups.',
                'Seleziona un punto sulla mappa per vedere i gruppi culturali dell’area.',
              )}
            </p>
          )}
        </div>
        <label className="story-field" htmlFor="story-profile-origin">
          <span>{t('All cultural roots', 'Tutte le origini culturali')}</span>
          <select
            id="story-profile-origin"
            value={selected || ''}
            onChange={(e) => choose(Number(e.target.value))}
          >
            <option value="">{t('Choose…', 'Scegli…')}</option>
            {tables.origin.rows.map((row, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1} · {local(row, lang)}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}
