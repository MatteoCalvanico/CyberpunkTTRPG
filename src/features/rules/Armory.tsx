import type { RulesProps } from './RulesStep.tsx';
import type { BuilderProps } from '../../model/types.ts';
import type { CatalogItem, Category, InventoryItem } from '../../model/rule-types.ts';
import type { MarketFilters, Funds } from './market-browser.ts';
type BrowserLanguage = Pick<BuilderProps, 'lang' | 't'> & { itemArt: (key: string) => string };
import { useState } from 'react';
import { categories, market } from '../../market.ts';
import { amt, installedPrice, langIndex } from '../../rules.ts';
import { itemIcon } from '../../art/itemIcons.ts';
import { itemDescriptions } from '../../data/itemDescriptions.ts';
import { Section } from './Controls.tsx';
import { MarketItem } from './MarketItem.tsx';
import { browseCatalog, indexCatalog, initialFilters } from './market-browser.ts';

const entries = Object.values(market);
const index = indexCatalog(market, itemDescriptions);
const pageSize = 9;
const categoryArt: Record<string, string> = {
  gear: 'kit',
  armor: 'kevlar',
  weapon: 'katana',
  cyber: 'cyberarm',
  net: 'deck',
  living: 'motorcycle',
};

function ManualItem({
  category,
  t,
  lang,
  onBuy,
  itemArt,
}: BrowserLanguage & { category: Category | ''; onBuy: (item: InventoryItem) => void }) {
  const [iconKey, setIconKey] = useState('custom');
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      values = new FormData(form),
      name = String(values.get('name')).trim();
    if (!name) return;
    onBuy({
      uid: crypto.randomUUID(),
      key: 'custom',
      category:
        Object.keys(categories).find((key): key is Category => key === values.get('category')) ??
        'gear',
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

function Departments({
  active,
  counts,
  total,
  lang,
  t,
  itemArt,
  choose,
}: BrowserLanguage & {
  active: string;
  counts: Record<string, number>;
  total: number;
  choose: (category: Category | '') => void;
}) {
  const l = langIndex(lang);
  return (
    <div className="market-departments" role="group" aria-label={t('Departments', 'Reparti')}>
      <button
        type="button"
        className="market-all"
        aria-pressed={!active}
        onClick={() => choose('')}
      >
        <span>{t('All departments', 'Tutti i reparti')}</span>
        <b>{total}</b>
      </button>
      {(Object.entries(categories) as [Category, readonly [string, string]][]).map(
        ([id, labels]) => (
          <button
            type="button"
            key={id}
            className="market-dept"
            aria-pressed={id === active}
            onClick={() => choose(id)}
          >
            <img src={itemArt(categoryArt[id])} alt="" width="42" height="42" />
            <span>{labels[l]}</span>
            <b>{counts[id]}</b>
          </button>
        ),
      )}
    </div>
  );
}

export function Armory({
  c,
  lang,
  t,
  update,
  notice,
  itemArt = itemIcon,
  funds,
  filters,
  setFilters,
}: RulesProps & {
  funds: Funds;
  filters: MarketFilters;
  setFilters: React.Dispatch<React.SetStateAction<MarketFilters>>;
}) {
  const [page, setPage] = useState(0),
    [chosen, setChosen] = useState<CatalogItem | null>(null);
  const l = langIndex(lang),
    { results, counts, amounts, total } = browseCatalog(index, filters, funds, c.inventory);
  const pages = Math.ceil(results.length / pageSize),
    activePage = Math.max(0, Math.min(pages - 1, page));
  const start = activePage * pageSize,
    end = Math.min(start + pageSize, results.length);
  const filtered = (Object.keys(initialFilters) as (keyof MarketFilters)[]).some(
    (key) => filters[key] !== initialFilters[key],
  );
  function filter(patch: Partial<MarketFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(0);
  }
  function buy(item: InventoryItem) {
    update({ inventory: [...c.inventory, item] });
    setChosen(null);
    notice?.(t('Added to loadout', 'Aggiunto alla dotazione') + ' · ' + item.label[l]);
  }
  return (
    <Section
      title={t('Equipment catalog', 'Catalogo dotazioni')}
      reference="pp. 61–93, 133–143"
      className="market-catalog"
    >
      <Departments
        {...{ counts, total, lang, t, itemArt }}
        active={filters.category}
        choose={(category) => filter({ category })}
      />
      <div className="market-filters">
        <label className="field">
          {t('Find equipment', 'Cerca equipaggiamento')}
          <input
            type="search"
            value={filters.query}
            onChange={(e) => filter({ query: e.target.value })}
            placeholder={t(
              'Name or description, in English or Italian',
              'Nome o descrizione, in italiano o inglese',
            )}
          />
        </label>
        <label className="field">
          {t('Maximum price (eb)', 'Prezzo massimo (eb)')}
          <input
            type="number"
            step=".01"
            min="0"
            value={filters.maxPrice}
            onChange={(e) => filter({ maxPrice: e.target.value })}
          />
        </label>
      </div>
      <div className="market-switches">
        <label>
          <input
            type="checkbox"
            checked={filters.affordable}
            onChange={(e) => filter({ affordable: e.target.checked })}
          />
          {t('Within budget', 'Nel mio budget')}
        </label>
        <label>
          <input
            type="checkbox"
            checked={filters.owned}
            onChange={(e) => filter({ owned: e.target.checked })}
          />
          {t('In my loadout', 'Nella mia dotazione')}
        </label>
        <button
          type="button"
          disabled={!filtered}
          className="rules-link"
          onClick={() => filter(initialFilters)}
        >
          {t('Reset filters', 'Azzera filtri')}
        </button>
      </div>
      <div className="market-result-count" role="status">
        {results.length === 1
          ? t('1 result', '1 risultato')
          : results.length + ' ' + t('results', 'risultati')}
      </div>
      {results.length > 0 ? (
        <>
          <div className="market-products">
            {results.slice(start, end).map((entry) => (
              <button
                type="button"
                className="market-card"
                key={entry.key}
                aria-haspopup="dialog"
                onClick={() => setChosen(entry)}
              >
                <span className="market-card-art">
                  <img width="66" height="66" loading="lazy" src={itemArt(entry.key)} alt="" />
                </span>
                <span className="market-card-text">
                  <strong>{entry.label[l]}</strong>
                  <span>{amt(installedPrice(entry), lang)} eb</span>
                </span>
                {amounts.has(entry.key) && (
                  <small className="market-quantity">
                    {t('Owned', 'In dotazione')} ×{amounts.get(entry.key)}
                  </small>
                )}
              </button>
            ))}
          </div>
          {pages > 1 && (
            <div className="armory-pages">
              <button
                className="button secondary"
                type="button"
                aria-label={t('Previous results', 'Risultati precedenti')}
                disabled={activePage === 0}
                onClick={() => setPage(activePage - 1)}
              >
                ←
              </button>
              <span>
                {start + 1}–{end} / {results.length}
              </span>
              <button
                className="button secondary"
                type="button"
                aria-label={t('Next results', 'Risultati successivi')}
                disabled={end === results.length}
                onClick={() => setPage(activePage + 1)}
              >
                →
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="rules-empty">
          {t(
            'Try a different department, price or search term.',
            'Prova un altro reparto, prezzo o termine di ricerca.',
          )}
        </p>
      )}
      <ManualItem
        key={filters.category}
        category={filters.category}
        lang={lang}
        t={t}
        onBuy={buy}
        itemArt={itemArt}
      />
      {chosen && (
        <MarketItem
          item={chosen}
          {...{ lang, t, itemArt, funds }}
          onBuy={buy}
          onClose={() => setChosen(null)}
        />
      )}
    </Section>
  );
}
