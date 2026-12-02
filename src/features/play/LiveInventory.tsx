import { HintButton, HintInput, HintSelect, HintTextarea } from '../../components/ControlHint.tsx';
import { lazy, Suspense, useState } from 'react';
import { unavailable } from '../../components/unavailable.ts';
import { categories, locations, market, implants } from '../../market.ts';
import { amt, langIndex, itemTitle } from '../../rules.ts';
import { initialFilters } from '../rules/market-browser.ts';
import type { Artwork } from '../../art/useArtwork.ts';
import {
  itemArmor,
  moveCash,
  releaseItem,
  setPlayItem,
  type PlayItem,
} from '../../play/session.ts';
import { LiveNumber, type SessionControls } from './LiveControls.tsx';

const ReferenceSheet = lazy(() =>
  import('../rules/MarketItem.tsx').then(({ MarketItem }) => ({ default: MarketItem })),
);
const SessionMarket = lazy(() => import('./SessionMarket.tsx'));
function validAmount(input: HTMLInputElement) {
  return input.validity.valid ? input.valueAsNumber : null;
}

function Funds({ s, save, t, lang, readOnly }: SessionControls) {
  const [page, setPage] = useState(0);
  const [amount, setAmount] = useState<number | null>(null),
    [memo, setMemo] = useState('');
  const reason =
    amount === null
      ? t(
          'Enter 0.01 to 999,999,999 eb, with up to two decimals.',
          'Inserisci da 0,01 a 999.999.999 eb, con al massimo due decimali.',
        )
      : !memo.trim()
        ? t('Enter a reason for this transaction.', 'Inserisci la causale del movimento.')
        : undefined;
  const perPage = 8,
    pages = Math.max(1, Math.ceil(s.ledger.length / perPage)),
    active = Math.min(page, pages - 1);
  return (
    <section className="live-panel">
      <header>
        <h3>{t('Funds', 'Fondi')}</h3>
        <b className="live-cash">{amt(s.cash, lang)} eb</b>
      </header>
      {!readOnly && (
        <form
          className="live-transaction"
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget,
              data = new FormData(f);
            if (reason || amount === null) return;
            const n = amount * (data.get('kind') === 'expense' ? -1 : 1),
              label = memo.trim();
            save(moveCash(s, n, [label, label], crypto.randomUUID()));
            setPage(0);
            f.reset();
            setAmount(null);
            setMemo('');
          }}
        >
          <label>
            {t('Transaction', 'Movimento')}
            <select aria-label={t('Transaction', 'Movimento')} name="kind">
              <option value="income">{t('Income', 'Entrata')}</option>
              <option value="expense">{t('Expense', 'Uscita')}</option>
            </select>
          </label>
          <label>
            {t('Amount (eb)', 'Importo (eb)')}
            <input
              name="amount"
              type="number"
              step=".01"
              min=".01"
              max="999999999"
              required
              onChange={(event) => setAmount(validAmount(event.currentTarget))}
            />
          </label>
          <label>
            {t('Reason', 'Causale')}
            <input
              name="memo"
              value={memo}
              onChange={(event) => setMemo(event.currentTarget.value)}
              required
              pattern=".*\S.*"
            />
          </label>
          <HintButton type="submit" {...unavailable(reason)}>
            {t('Record', 'Registra')}
          </HintButton>
        </form>
      )}
      {s.ledger.length > 0 && (
        <details className="live-disclosure">
          <summary>
            {t('Transaction history', 'Storico movimenti')} ({s.ledger.length})
          </summary>
          <ol className="live-ledger">
            {s.ledger
              .slice(
                Math.max(0, s.ledger.length - (active + 1) * perPage),
                s.ledger.length - active * perPage,
              )
              .reverse()
              .map(({ id, label, amount }) => (
                <li key={id}>
                  <span>{t(...label)}</span>
                  <b>
                    {amount > 0 ? '+' : ''}
                    {amt(amount, lang)} eb
                  </b>
                </li>
              ))}
          </ol>
          <Pager page={active} pages={pages} go={setPage} t={t} />
        </details>
      )}
    </section>
  );
}
function Pager({
  page,
  pages,
  go,
  t,
}: {
  page: number;
  pages: number;
  go: (n: number) => void;
  t: SessionControls['t'];
}) {
  if (pages < 2) return null;
  return (
    <div className="live-pages">
      <HintButton
        type="button"
        disabled={!page}
        data-disabled-reason={
          !page ? t('This is the first page.', 'Sei già sulla prima pagina.') : undefined
        }
        onClick={() => go(page - 1)}
      >
        {t('Previous', 'Indietro')}
      </HintButton>
      <span>
        {page + 1} / {pages}
      </span>
      <HintButton
        type="button"
        disabled={page >= pages - 1}
        data-disabled-reason={
          page >= pages - 1 ? t('This is the last page.', 'Sei già sull’ultima pagina.') : undefined
        }
        onClick={() => go(page + 1)}
      >
        {t('Next', 'Avanti')}
      </HintButton>
    </div>
  );
}
function ItemView({
  s,
  save,
  t,
  lang,
  readOnly,
  item,
  close,
  onReference,
}: SessionControls & { item: PlayItem; close: () => void; onReference: () => void }) {
  const [proceeds, setProceeds] = useState<number | null>(0);
  const reason =
    proceeds === null
      ? t(
          'Enter 0 to discard, or a sale price up to 999,999,999 eb with up to two decimals.',
          'Inserisci 0 per scartare, oppure un ricavo fino a 999.999.999 eb con al massimo due decimali.',
        )
      : undefined;
  const patch = (patch: Partial<PlayItem>) => save(setPlayItem(s, item.uid, patch));
  const entry = market[item.key],
    armor = itemArmor(item),
    isImplant = item.category === 'cyber';
  const decks = entry?.mu ? s.items.filter((i) => market[i.key]?.capacity) : [];
  return (
    <div className="live-item-fields">
      <button type="button" onClick={onReference}>
        {t('Open item sheet', 'Apri scheda oggetto')}
      </button>
      <div className="live-item-facts">
        {entry?.damage && (
          <span>
            {t('Game damage', 'Danni di gioco')} <b>{entry.damage}</b>
          </span>
        )}
        {entry?.shots && (
          <span>
            {t('Capacity', 'Capienza')} <b>{entry.shots}</b>
          </span>
        )}
        {entry?.capacity && <span>{entry.capacity} MU</span>}
        {entry?.mu && <span>{entry.mu} MU</span>}
        {armor.max > 0 && (
          <span>
            SP {armor.max} · EV {entry?.ev || 0}
          </span>
        )}
      </div>
      {implants[item.key] && <p className="live-help">{t(...implants[item.key])}</p>}
      {entry?.requires && !s.items.some((other) => other.key === entry.requires) && (
        <p className="live-help">
          {t('Required base implant', 'Impianto base richiesto')} ·{' '}
          {t(...market[entry.requires].label)}
        </p>
      )}
      {!isImplant && (
        <label className="live-check">
          <HintInput
            type="checkbox"
            checked={!!item.worn}
            disabled={readOnly}
            data-disabled-reason={
              readOnly
                ? t(
                    'Restore the dossier to the roster to edit it.',
                    'Ripristina il dossier nel roster per modificarlo.',
                  )
                : undefined
            }
            onChange={(e) => patch({ worn: e.target.checked })}
          />
          {t('Equipped', 'Equipaggiato')}
        </label>
      )}
      {entry?.mu && (
        <label>
          {t('Program location', 'Posizione programma')}
          <HintSelect
            aria-label={t('Program location', 'Posizione programma')}
            disabled={readOnly}
            data-disabled-reason={
              readOnly
                ? t(
                    'Restore the dossier to the roster to edit it.',
                    'Ripristina il dossier nel roster per modificarlo.',
                  )
                : undefined
            }
            value={item.deck || ''}
            onChange={(e) => patch({ deck: e.target.value })}
          >
            <option value="">{t('Offline storage', 'Archivio offline')}</option>
            {decks.map((d) => (
              <option key={d.uid} value={d.uid}>
                {t(...d.label)}
              </option>
            ))}
          </HintSelect>
        </label>
      )}
      {(entry?.shots || (item.key === 'custom' && item.category === 'weapon')) && (
        <div className="live-form-grid">
          <label>
            {t('Rounds loaded', 'Colpi caricati')}
            <LiveNumber
              readOnly={readOnly}
              value={item.ammo}
              min={0}
              max={entry?.shots ?? Number.MAX_SAFE_INTEGER}
              set={(n) => patch({ ammo: n })}
              title={t('Rounds loaded', 'Colpi caricati')}
            />
          </label>
          <label>
            {t('Reserve rounds', 'Colpi di riserva')}
            <LiveNumber
              readOnly={readOnly}
              value={item.reserve}
              min={0}
              max={Number.MAX_SAFE_INTEGER}
              set={(n) => patch({ reserve: n })}
              title={t('Reserve rounds', 'Colpi di riserva')}
            />
          </label>
        </div>
      )}
      {armor.areas.length > 0 && (
        <fieldset className="live-armor">
          <legend>{t('Current SP by location', 'SP correnti per zona')}</legend>
          {armor.areas.map((area) => (
            <label key={area}>
              {t(...locations[area])}
              <LiveNumber
                title={'SP ' + t(...locations[area])}
                value={item.protection?.[area] ?? armor.max}
                min={0}
                max={armor.max}
                readOnly={readOnly}
                set={(n) => patch({ protection: { ...item.protection, [area]: n } })}
              />
            </label>
          ))}
        </fieldset>
      )}
      <label>
        {t('Condition or resources', 'Stato o risorse')}
        <HintInput
          readOnly={readOnly}
          value={item.condition || ''}
          onChange={(e) => patch({ condition: e.target.value })}
        />
      </label>
      <label>
        {t('Item notes', 'Note oggetto')}
        <HintTextarea
          readOnly={readOnly}
          aria-label={t('Item notes', 'Note oggetto')}
          rows={2}
          value={item.note ?? ''}
          onChange={(e) => patch({ note: e.target.value })}
        />
      </label>
      {!readOnly && (
        <details className="live-disclosure">
          <summary>{t('Sell or remove', 'Vendi o rimuovi')}</summary>
          <form
            className="live-transaction"
            onSubmit={(e) => {
              e.preventDefault();
              if (proceeds === null) return;
              save(releaseItem(s, item.uid, proceeds, crypto.randomUUID()));
              close();
            }}
          >
            <label>
              {t('Sale proceeds (0 to discard)', 'Ricavo (0 per scartare)')}
              <input
                name="proceeds"
                type="number"
                min="0"
                max="999999999"
                step=".01"
                defaultValue="0"
                onChange={(event) => setProceeds(validAmount(event.currentTarget))}
                required
              />
            </label>
            <HintButton type="submit" {...unavailable(reason)}>
              {t('Remove from inventory', 'Rimuovi dall’inventario')}
            </HintButton>
          </form>
        </details>
      )}
      <small>
        {t('Recorded cost', 'Costo registrato')} {amt(item.price, lang)} eb
      </small>
    </div>
  );
}
export default function LiveInventory(
  props: SessionControls & { art: Artwork; sp: Record<string, number>; excessLayers: string[] },
) {
  const { s, t, lang, readOnly, art, sp, excessLayers } = props,
    [selected, setSelected] = useState(''),
    [reference, setReference] = useState<PlayItem | null>(null),
    [catalogOpen, setCatalogOpen] = useState(false),
    [catalogFilters, setCatalogFilters] = useState(initialFilters),
    [catalogPage, setCatalogPage] = useState(0),
    [page, setPage] = useState(0),
    [filter, setFilter] = useState('');
  const filtered = s.items.filter((i) =>
    itemTitle(i, langIndex(lang)).toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()),
  );
  const perPage = 12,
    pages = Math.max(1, Math.ceil(filtered.length / perPage)),
    active = Math.min(page, pages - 1);
  return (
    <>
      <Funds {...props} />
      <section className="live-panel">
        <header>
          <h3>{t('Armor coverage', 'Protezione per zona')}</h3>
          <small>pp. 101–102</small>
        </header>
        <dl className="live-derived">
          {Object.entries(locations).map(([id, name]) => (
            <div key={id}>
              <dt>{t(...name)}</dt>
              <dd>{sp[id]} SP</dd>
            </div>
          ))}
        </dl>
        {excessLayers.length > 0 && (
          <p className="live-help">
            {t(
              'Check layering: at most three layers and one hard armor per location.',
              'Verifica gli strati: ogni zona ammette fino a tre strati e una sola armatura rigida.',
            )}{' '}
            {excessLayers.map((area) => t(...locations[area])).join(', ')}
          </p>
        )}
      </section>
      <section className="live-panel">
        <header>
          <h3>{t('Carried inventory', 'Inventario in partita')}</h3>
          <small>
            {s.items.length} {t('items', 'oggetti')}
          </small>
        </header>
        {!readOnly && (
          <button
            className="button primary"
            type="button"
            aria-haspopup="dialog"
            onClick={() => setCatalogOpen(true)}
          >
            {t('Acquire an item', 'Acquisisci un oggetto')}
          </button>
        )}
        {s.items.length > 0 && (
          <label>
            {t('Find carried gear', 'Cerca nell’inventario')}
            <input
              type="search"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(0);
              }}
            />
          </label>
        )}
        {!filtered.length && (
          <p className="live-help">
            {filter
              ? t('No matching items.', 'Nessun oggetto corrispondente.')
              : t('Inventory is empty.', 'L’inventario è vuoto.')}
          </p>
        )}
        <div className="live-items">
          {filtered.slice(active * perPage, (active + 1) * perPage).map((item) => (
            <div className="live-item" key={item.uid}>
              <button
                type="button"
                className="live-item-toggle"
                aria-expanded={selected === item.uid}
                onClick={() => setSelected(selected === item.uid ? '' : item.uid)}
              >
                <img
                  alt=""
                  src={art.item(item.iconKey || item.key)}
                  width="40"
                  height="40"
                  loading="lazy"
                />
                <span>
                  <b>{itemTitle(item, langIndex(lang))}</b>
                  <small>
                    {t(...categories[item.category])}
                    {item.worn ? ' · ' + t('equipped', 'equipaggiato') : ''}
                  </small>
                </span>
                <i aria-hidden="true">{selected === item.uid ? '−' : '+'}</i>
              </button>
              {selected === item.uid && (
                <ItemView
                  {...props}
                  item={item}
                  onReference={() => setReference(item)}
                  close={() => setSelected('')}
                />
              )}
            </div>
          ))}
        </div>
        <Pager page={active} pages={pages} go={setPage} t={t} />
      </section>
      {catalogOpen && !readOnly && (
        <Suspense fallback={<p role="status">{t('Opening catalog…', 'Apertura del catalogo…')}</p>}>
          <SessionMarket
            {...props}
            itemArt={art.item}
            filters={catalogFilters}
            setFilters={setCatalogFilters}
            page={catalogPage}
            setPage={setCatalogPage}
            close={() => setCatalogOpen(false)}
          />
        </Suspense>
      )}
      {reference && (
        <Suspense
          fallback={
            <p role="status">{t('Opening item sheet…', 'Apertura della scheda oggetto…')}</p>
          }
        >
          <ReferenceSheet
            owned
            item={reference}
            t={t}
            lang={lang}
            itemArt={art.item}
            onClose={() => setReference(null)}
          />
        </Suspense>
      )}
    </>
  );
}
