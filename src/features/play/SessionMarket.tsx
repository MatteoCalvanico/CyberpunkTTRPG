import { HintButton } from '../../components/ControlHint.tsx';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { amt, allowedLoss, catalogPurchase, installedPrice } from '../../rules.ts';
import { acquireItem } from '../../play/session.ts';
import type { CatalogItem, InventoryItem } from '../../model/rule-types.ts';
import Modal from '../../components/Modal.tsx';
import { EquipmentCatalog, ManualItem, numericField } from '../rules/EquipmentCatalog.tsx';
import { MarketItem } from '../rules/MarketItem.tsx';
import type { MarketFilters } from '../rules/market-browser.ts';
import type { SessionControls } from './LiveControls.tsx';
import './session-market.css';

type Props = SessionControls & {
  itemArt: (key: string) => string;
  filters: MarketFilters;
  setFilters: Dispatch<SetStateAction<MarketFilters>>;
  page: number;
  setPage: (page: number) => void;
  close: () => void;
};
function AgreedPurchase({
  entry,
  s,
  t,
  lang,
  buy,
}: Pick<Props, 's' | 't' | 'lang'> & { entry: CatalogItem; buy: (item: InventoryItem) => void }) {
  const [price, setPrice] = useState(String(installedPrice(entry)));
  const results = allowedLoss(entry.humanity),
    [hl, setHl] = useState(results[0]);
  const paid = numericField(price, 999999999, 100);
  const reason =
    paid === null
      ? t(
          'Enter an amount between 0 and 999,999,999 eb with up to two decimal places.',
          'Inserisci un importo fra 0 e 999.999.999 eb con al massimo due decimali.',
        )
      : undefined;
  return (
    <form
      className="market-checkout session-checkout"
      onSubmit={(event) => {
        event.preventDefault();
        if (paid === null) return;
        buy({ ...catalogPurchase(entry, hl, crypto.randomUUID()), price: paid });
      }}
    >
      <label className="field">
        {t('Amount paid (eb)', 'Prezzo pagato (eb)')}
        <input
          name="price"
          type="number"
          step=".01"
          min="0"
          max="999999999"
          required
          value={price}
          onChange={(event) => setPrice(event.currentTarget.value)}
        />
      </label>
      {entry.humanity && (
        <label className="field">
          {t('Humanity loss', 'Perdita di umanità')}
          <select
            aria-label={t('Humanity loss', 'Perdita di umanità')}
            value={hl}
            onChange={(event) => setHl(Number(event.currentTarget.value))}
          >
            {results.map((result) => (
              <option key={result}>{result}</option>
            ))}
          </select>
        </label>
      )}
      <small>
        {t(
          'Use the agreed price, including installation. Enter 0 for a gift or recovered gear.',
          'Inserisci il prezzo concordato, installazione compresa. Usa 0 per un regalo o un oggetto recuperato.',
        )}
      </small>
      {paid !== null && (
        <p className={s.cash - paid < 0 ? 'market-over' : ''}>
          {t('Balance after purchase', 'Saldo dopo l’acquisto')}{' '}
          <strong>{amt(s.cash - paid, lang)} eb</strong>
        </p>
      )}
      <HintButton
        className="button primary"
        type="submit"
        disabled={!!reason}
        data-disabled-reason={reason}
      >
        {t('Add to inventory', 'Aggiungi all’inventario')}
      </HintButton>
    </form>
  );
}
export default function SessionMarket({
  s,
  save,
  t,
  lang,
  itemArt,
  filters,
  setFilters,
  page,
  setPage,
  close,
}: Props) {
  const [chosen, setChosen] = useState<CatalogItem | null>(null),
    [feedback, setFeedback] = useState('');
  function buy(item: InventoryItem) {
    const next = acquireItem(s, item, item.price);
    if (next === s) {
      setFeedback(
        t(
          'The transaction could not be recorded.',
          'Non è stato possibile registrare la transazione.',
        ),
      );
      return;
    }
    save(next);
    setChosen(null);
    setFeedback(t('Added to inventory', 'Aggiunto all’inventario') + ' · ' + t(...item.label));
  }
  return (
    <>
      <Modal
        title={t('Equipment catalog', 'Catalogo dotazioni')}
        onClose={close}
        t={t}
        className="session-market-modal"
      >
        <div className="session-market-wallet">
          <span>{t('Current balance', 'Saldo corrente')}</span>
          <strong>{amt(s.cash, lang)} eb</strong>
        </div>
        <p className="session-market-feedback" role="status">
          {feedback}
        </p>
        <div className="session-market-browser">
          <EquipmentCatalog
            inventory={s.items}
            funds={{ balance: s.cash, allowance: 0, covered: 0 }}
            {...{ filters, setFilters, page, setPage, lang, t, itemArt }}
            onInspect={(item) => {
              setFeedback('');
              setChosen(item);
            }}
          />
          <ManualItem
            key={filters.category}
            category={filters.category}
            cash={s.cash}
            {...{ lang, t, itemArt }}
            onBuy={buy}
          />
        </div>
      </Modal>
      {chosen && (
        <MarketItem
          key={chosen.key}
          item={chosen}
          preview
          {...{ lang, t, itemArt }}
          onClose={() => setChosen(null)}
        >
          <AgreedPurchase entry={chosen} {...{ s, t, lang, buy }} />
        </MarketItem>
      )}
    </>
  );
}
