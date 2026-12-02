import { rulesSummary } from '../../rules.js';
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
  return (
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
            <span key={item.uid}>
              <img src={art.item(item.iconKey || item.key)} alt="" />
              {item.label[lang === 'it' ? 1 : 0]}
            </span>
          ))}
        </div>
      )}
      <h3>{t('Personal record', 'Fascicolo personale')}</h3>
      <Rows items={storySummary(c, lang)} />
      <button className="button secondary" onClick={onExport}>
        {t('Export dossier ZIP', 'Esporta dossier ZIP')}
      </button>
    </article>
  );
}
