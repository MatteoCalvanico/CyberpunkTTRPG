import { useState } from 'react';
import { MarketItem } from '../rules/MarketItem.jsx';
import { itemTitle, langIndex, rulesSummary } from '../../rules.js';
import { storySummary } from '../../story.js';
import { roleFor } from '../../model/character.js';

function Rows({ items }) {
  return (
    <dl className="report-rows">
      {items.map(([name, value], index) => (
        <div key={name + index}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export default function FinalReport({ c, lang, t, art, portraitUrl, onExport }) {
  const role = roleFor(c.role);
  const [detail, setDetail] = useState(null);
  return (
    <>
      <article className="report">
        <header className="report-header">
          {(portraitUrl || role) && <img src={portraitUrl || art.role(c.role)} alt="" />}
          <div>
            <small>{t('Subject', 'Soggetto')}</small>
            <h2>{c.handle || '—'}</h2>
            <p>
              {role?.name[lang === 'it' ? 1 : 0]} · {role?.special[lang === 'it' ? 1 : 0]}
            </p>
          </div>
        </header>
        <h3>{t('Field assessment', 'Valutazione operativa')}</h3>
        <Rows items={rulesSummary(c, lang)} />
        {c.inventory.length > 0 && (
          <div className="evidence-strip">
            {c.inventory.map((item) => (
              <button
                type="button"
                key={item.uid}
                aria-haspopup="dialog"
                onClick={() => setDetail(item)}
              >
                <img src={art.item(item.iconKey || item.key)} alt="" />
                {itemTitle(item, langIndex(lang))}
              </button>
            ))}
          </div>
        )}
        <h3>{t('Personal record', 'Fascicolo personale')}</h3>
        <Rows items={storySummary(c, lang)} />
        <button className="button secondary" onClick={onExport}>
          {t('Export dossier ZIP', 'Esporta dossier ZIP')}
        </button>
      </article>
      {detail && (
        <MarketItem
          item={detail}
          owned
          lang={lang}
          t={t}
          itemArt={art.item}
          onClose={() => setDetail(null)}
        />
      )}
    </>
  );
}
