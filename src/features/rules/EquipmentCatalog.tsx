import { HintButton } from '../../components/ControlHint.tsx';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { categories, market } from '../../market.ts';
import { amt, installedPrice, langIndex } from '../../rules.ts';
import type { BuilderProps } from '../../model/types.ts';
import type { Category, CatalogItem, InventoryItem } from '../../model/rule-types.ts';
import { itemDescriptions } from '../../data/itemDescriptions.ts';
import {
  browseCatalog,
  indexCatalog,
  initialFilters,
  purchaseFunding,
  type MarketFilters,
  type Funds,
} from './market-browser.ts';
type BrowserLanguage = Pick<BuilderProps, 'lang' | 't'> & { itemArt: (key: string) => string };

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

export function numericField(raw: string, maximum: number, units: number) {
  const value = Number(raw);
  if (
    !raw.trim() ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > maximum ||
    Math.round(value * units) / units !== value
  )
    return null;
  return value;
}

export function ManualItem({
  category,
  t,
  lang,
  onBuy,
  itemArt,
  cash,
  funds,
}: BrowserLanguage & {
  category: Category | '';
  onBuy: (item: InventoryItem) => void;
  cash?: number;
  funds?: Funds;
}) {
  const [iconKey, setIconKey] = useState('custom');
  const [price, setPrice] = useState(cash !== undefined ? '0' : '');
  const [name, setName] = useState(''),
    [kind, setKind] = useState<Category>(category || 'gear'),
    [hl, setHl] = useState('0');
  const paid = numericField(price, 999999999, 100),
    loss = numericField(hl, cash === undefined ? 999 : 10000, cash === undefined ? 2 : 10);
  const funding = funds && paid !== null ? purchaseFunding(kind, paid, funds) : null;
  let reason: string | undefined;
  if (!name.trim()) reason = t('Enter an item name.', 'Inserisci il nome dell’oggetto.');
  else if (paid === null)
    reason = t(
      'Enter an amount between 0 and 999,999,999 eb with up to two decimal places.',
      'Inserisci un importo fra 0 e 999.999.999 eb con al massimo due decimali.',
    );
  else if (loss === null)
    reason =
      cash === undefined
        ? t(
            'Enter a Humanity loss from 0 to 999 in half-point increments.',
            'Inserisci una perdita di Umanità da 0 a 999 a intervalli di mezzo punto.',
          )
        : t(
            'Enter a Humanity loss from 0 to 10,000 with up to one decimal place.',
            'Inserisci una perdita di Umanità da 0 a 10.000 con al massimo un decimale.',
          );
  else if (funding && funding.balance < 0)
    reason =
      t('Missing funds', 'Fondi mancanti') +
      ' · ' +
      amt(-funding.balance, lang) +
      ' eb' +
      (funding.credit ? t(' after employer credit.', ' dopo il contributo del datore.') : '');
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (reason || paid === null || loss === null) return;
    const form = e.currentTarget,
      values = new FormData(form),
      title = name.trim();
    onBuy({
      uid: crypto.randomUUID(),
      key: 'custom',
      category: kind,
      label: [title, title],
      price: paid,
      hl: loss,
      note: String(values.get('note')).trim(),
      ...(iconKey !== 'custom' ? { iconKey } : {}),
    });
    form.reset();
    setName('');
    setKind(category || 'gear');
    setHl('0');
    setPrice(cash !== undefined ? '0' : '');
    setIconKey('custom');
  }
  return (
    <details className="rules-disclosure armory-custom">
      <summary>
        {cash === undefined
          ? t('Record an item from your book', 'Registra un articolo del manuale')
          : t('Custom item', 'Oggetto personalizzato')}
      </summary>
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
            <input
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={cash === undefined ? 150 : undefined}
              pattern=".*\S.*"
            />
          </label>
          <label className="field">
            {t('Category', 'Categoria')}
            <select
              name="category"
              aria-label={t('Category', 'Categoria')}
              value={kind}
              onChange={(e) => setKind(e.currentTarget.value as Category)}
            >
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
              <select
                aria-label={t('Representative icon', 'Icona rappresentativa')}
                value={iconKey}
                onChange={(e) => setIconKey(e.target.value)}
              >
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
            {cash === undefined
              ? t('Total price (eb)', 'Prezzo totale (eb)')
              : t('Amount paid (eb)', 'Prezzo pagato (eb)')}
            <input
              type="number"
              step=".01"
              name="price"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              min="0"
              max="999999999"
              required
            />
          </label>
          <label className="field">
            {t('Humanity lost', 'Umanità persa')}
            <input
              type="number"
              step={cash === undefined ? '.5' : '.1'}
              name="hl"
              min="0"
              max={cash === undefined ? 999 : 10000}
              value={hl}
              onChange={(e) => setHl(e.target.value)}
              required
            />
          </label>
          <label className="field">
            {t('Notes & book page', 'Note e pagina del manuale')}
            <input name="note" maxLength={cash === undefined ? 1000 : undefined} />
          </label>
        </div>
        {cash !== undefined && paid !== null && (
          <p className="session-catalog-total">
            {t('Balance after purchase', 'Saldo dopo l’acquisto')}{' '}
            <strong>{amt(cash - paid, lang)} eb</strong>
          </p>
        )}
        <HintButton
          type="submit"
          className="button secondary"
          disabled={!!reason}
          data-disabled-reason={reason}
        >
          {cash === undefined
            ? t('Add manual entry', 'Aggiungi voce manuale')
            : t('Add to inventory', 'Aggiungi all’inventario')}
        </HintButton>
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

export function EquipmentCatalog({
  inventory,
  lang,
  t,
  itemArt,
  funds,
  filters,
  setFilters,
  page,
  setPage,
  onInspect,
}: BrowserLanguage & {
  inventory: readonly InventoryItem[];
  funds: Funds;
  filters: MarketFilters;
  setFilters: Dispatch<SetStateAction<MarketFilters>>;
  page: number;
  setPage: (page: number) => void;
  onInspect: (entry: CatalogItem) => void;
}) {
  const l = langIndex(lang),
    { results, counts, amounts, total } = browseCatalog(index, filters, funds, inventory);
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
  return (
    <>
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
        <HintButton
          type="button"
          disabled={!filtered}
          data-disabled-reason={
            !filtered ? t('No filters are active.', 'Nessun filtro attivo.') : undefined
          }
          className="rules-link"
          onClick={() => filter(initialFilters)}
        >
          {t('Reset filters', 'Azzera filtri')}
        </HintButton>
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
                onClick={() => onInspect(entry)}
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
              <HintButton
                className="button secondary"
                type="button"
                aria-label={t('Previous results', 'Risultati precedenti')}
                disabled={activePage === 0}
                data-disabled-reason={
                  activePage === 0
                    ? t('This is the first page.', 'Sei già sulla prima pagina.')
                    : undefined
                }
                onClick={() => setPage(activePage - 1)}
              >
                ←
              </HintButton>
              <span>
                {start + 1}–{end} / {results.length}
              </span>
              <HintButton
                className="button secondary"
                type="button"
                aria-label={t('Next results', 'Risultati successivi')}
                disabled={end === results.length}
                data-disabled-reason={
                  end === results.length
                    ? t('This is the last page.', 'Sei già sull’ultima pagina.')
                    : undefined
                }
                onClick={() => setPage(activePage + 1)}
              >
                →
              </HintButton>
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
    </>
  );
}
