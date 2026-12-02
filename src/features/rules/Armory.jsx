import React, { useState } from 'react';
import { categories, implants, locations, market, surgeryFees } from '../../market.js';
import {
  allowedLoss,
  amt,
  catalogPurchase,
  finances,
  installedPrice,
  langIndex,
  rollLoss,
} from '../../rules.js';
import { itemIcon } from '../../art/itemIcons.js';
import { Section } from './Controls.jsx';

const entries = Object.values(market);
const pageSize = 6;

function ItemDetail({ entry, c, lang, t, onBuy, itemArt }) {
  const l = langIndex(lang),
    f = finances(c),
    [loss, setLoss] = useState('roll');
  const label = entry.label[l],
    price = installedPrice(entry),
    lossValues = allowedLoss(entry.humanity);
  const spendable = f.balance + (entry.category === 'cyber' ? f.allowance - f.covered : 0);
  const rows = [];
  if (entry.humanity) {
    rows.push(
      [t('Hardware', 'Impianto'), amt(entry.price, lang) + ' eb'],
      [t('Surgery', 'Intervento'), amt(surgeryFees[entry.surgery], lang) + ' eb'],
      [t('Humanity cost', 'Costo in Umanità'), entry.humanity],
    );
  }
  if (entry.sp)
    rows.push(
      [t('Protection', 'Protezione'), 'SP ' + entry.sp + ' · EV ' + entry.ev],
      [t('Coverage', 'Zone coperte'), entry.areas.map((key) => locations[key][l]).join(', ')],
    );
  if (entry.damage) rows.push([t('Damage', 'Danni'), entry.damage], ['ROF', entry.rate]);
  if (entry.shots) rows.push([t('Capacity', 'Capacità'), entry.shots + ' ' + t('shots', 'colpi')]);
  if (entry.mu || entry.capacity)
    rows.push([t('Memory', 'Memoria'), (entry.mu ?? entry.capacity) + ' MU']);
  if (entry.requires) rows.push([t('Requires', 'Richiede'), market[entry.requires].label[l]]);
  function buy() {
    onBuy(
      catalogPurchase(
        entry,
        loss === 'roll' ? rollLoss(entry.humanity) : Number(loss),
        crypto.randomUUID(),
      ),
    );
  }
  return (
    <aside className="armory-inspector" aria-label={t('Item details', 'Dettagli articolo')}>
      <div className="armory-scan">
        <img width="96" height="96" src={itemArt(entry.key)} alt="" />
      </div>
      <small>{categories[entry.category][l]}</small>
      <h4>{label}</h4>
      <strong className="armory-price">
        {amt(price, lang)} <small>eb</small>
      </strong>
      {rows.length > 0 && (
        <dl className="armory-specs">
          {rows.map(([key, n]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
      )}
      {implants[entry.key] && <p>{implants[entry.key][l]}</p>}
      {lossValues.length > 1 && (
        <label className="field">
          {t('Humanity result', 'Risultato Umanità')}
          <select value={loss} onChange={(e) => setLoss(e.target.value)}>
            <option value="roll">{t('Roll on installation', 'Tira all’installazione')}</option>
            {lossValues.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      <button type="button" className="button primary" onClick={buy}>
        {t('Add to loadout', 'Aggiungi alla dotazione')} +
      </button>
      {c.payday && price > spendable && (
        <p className="rules-warning">
          {t('Over budget by', 'Oltre il saldo di')} {amt(price - spendable, lang)} eb
        </p>
      )}
    </aside>
  );
}

function ManualItem({ category, t, lang, onBuy, itemArt }) {
  const [iconKey, setIconKey] = useState('custom');
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      values = new FormData(form),
      name = String(values.get('name')).trim();
    if (!name) return;
    onBuy({
      uid: crypto.randomUUID(),
      key: 'custom',
      category: values.get('category'),
      label: [name, name],
      price: Number(values.get('price')),
      hl: Number(values.get('hl')),
      note: String(values.get('note')).trim(),
      ...(iconKey !== 'custom' ? { iconKey } : {}),
    });
    form.reset();
    setIconKey('custom');
  }
  return (
    <details className="rules-disclosure armory-custom">
      <summary>{t('Record an item from your book', 'Registra un articolo del manuale')}</summary>
      <p className="rules-hint">
        {t(
          'Use the table-approved total price, including installation for an implant. Record any other values in notes.',
          'Usa il prezzo totale concordato al tavolo, intervento incluso per gli impianti. Registra gli altri valori nelle note.',
        )}
      </p>
      <form onSubmit={submit}>
        <div className="field-grid">
          <label className="field">
            {t('Name', 'Nome')}
            <input name="name" required maxLength={150} pattern=".*\S.*" />
          </label>
          <label className="field">
            {t('Category', 'Categoria')}
            <select name="category" defaultValue={category || 'gear'}>
              {Object.entries(categories).map(([key, title]) => (
                <option key={key} value={key}>
                  {title[langIndex(lang)]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {t('Representative icon', 'Icona rappresentativa')}
            <span className="armory-icon-choice">
              <img src={itemArt(iconKey)} alt="" width="34" height="34" />
              <select value={iconKey} onChange={(e) => setIconKey(e.target.value)}>
                <option value="custom">{t('Generic item', 'Oggetto generico')}</option>
                {entries.map((entry) => (
                  <option key={entry.key} value={entry.key}>
                    {entry.label[langIndex(lang)]}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <label className="field">
            {t('Total price (eb)', 'Prezzo totale (eb)')}
            <input type="number" step=".01" name="price" min="0" max="999999999" required />
          </label>
          <label className="field">
            {t('Humanity lost', 'Umanità persa')}
            <input type="number" step=".5" name="hl" min="0" max="999" defaultValue="0" required />
          </label>
          <label className="field">
            {t('Notes & book page', 'Note e pagina del manuale')}
            <input name="note" maxLength={1000} />
          </label>
        </div>
        <button type="submit" className="button secondary">
          {t('Add manual entry', 'Aggiungi voce manuale')}
        </button>
      </form>
    </details>
  );
}

export function Armory({ c, lang, t, update, notice, itemArt = itemIcon }) {
  const [category, setCategory] = useState('gear'),
    [text, setText] = useState(''),
    [page, setPage] = useState(0),
    [chosen, setChosen] = useState('');
  const l = langIndex(lang),
    needle = text.trim().toLocaleLowerCase(lang);
  const results = entries.filter(
    (item) =>
      (!category || item.category === category) &&
      item.label.some((label) => label.toLocaleLowerCase(lang).includes(needle)),
  );
  const pages = Math.ceil(results.length / pageSize),
    window = results.slice(page * pageSize, (page + 1) * pageSize);
  const selected = window.find((i) => i.key === chosen) || window[0];
  const qty = new Map();
  for (const item of c.inventory) qty.set(item.key, (qty.get(item.key) || 0) + 1);
  function buy(item) {
    update({ inventory: [...c.inventory, item] });
    notice?.(t('Added to loadout', 'Aggiunto alla dotazione') + ' · ' + item.label[l]);
  }
  return (
    <Section title={t('Equipment catalog', 'Catalogo dotazioni')} reference="pp. 61–93, 133–143">
      <div className="armory-filters">
        <label className="field">
          {t('Category', 'Categoria')}
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(0);
            }}
          >
            <option value="">{t('All categories', 'Tutte le categorie')}</option>
            {Object.entries(categories).map(([id, label]) => (
              <option key={id} value={id}>
                {label[l]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t('Find equipment', 'Cerca equipaggiamento')}
          <input
            type="search"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPage(0);
            }}
            placeholder={t('Item name…', 'Nome articolo…')}
          />
        </label>
      </div>
      {selected ? (
        <div className="armory-browse">
          <div>
            <div className="armory-grid">
              {window.map((entry) => (
                <button
                  type="button"
                  key={entry.key}
                  className="armory-card"
                  aria-pressed={selected.key === entry.key}
                  onClick={() => setChosen(entry.key)}
                >
                  <span className="armory-card-image">
                    <img width="52" height="52" src={itemArt(entry.key)} alt="" />
                  </span>
                  <span className="armory-card-info">
                    <strong>{entry.label[l]}</strong>
                    <span>
                      {amt(installedPrice(entry), lang)} eb
                      {qty.get(entry.key) ? ' · ×' + qty.get(entry.key) : ''}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            {pages > 1 && (
              <div className="armory-pages">
                <button
                  className="button secondary"
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                  aria-label={t('Previous results', 'Risultati precedenti')}
                >
                  ←
                </button>
                <span>
                  {page * pageSize + 1}–{Math.min(results.length, (page + 1) * pageSize)} /{' '}
                  {results.length}
                </span>
                <button
                  className="button secondary"
                  type="button"
                  disabled={page + 1 >= pages}
                  onClick={() => setPage(page + 1)}
                  aria-label={t('Next results', 'Risultati successivi')}
                >
                  →
                </button>
              </div>
            )}
          </div>
          <ItemDetail
            entry={selected}
            key={selected.key}
            c={c}
            lang={lang}
            t={t}
            onBuy={buy}
            itemArt={itemArt}
          />
        </div>
      ) : (
        <p className="rules-empty" role="status">
          {t(
            'No matching items. Change the name or category.',
            'Nessun articolo corrisponde. Cambia nome o categoria.',
          )}
        </p>
      )}
      <ManualItem
        key={category}
        category={category}
        lang={lang}
        t={t}
        onBuy={buy}
        itemArt={itemArt}
      />
    </Section>
  );
}
