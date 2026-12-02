import { HintButton } from '../../components/ControlHint.tsx';
import { unavailable } from '../../components/unavailable.ts';
import type { Lang, Translate } from '../../model/types.ts';
import type { CatalogItem, InventoryItem } from '../../model/rule-types.ts';
import type { Funds } from './market-browser.ts';
type Conditions = { installationReason?: string; humanity?: number; carryOnly?: boolean };
type PurchaseProps = Conditions & {
  entry: CatalogItem;
  funds: Funds;
  t: Translate;
  lang: Lang;
  onBuy: (item: InventoryItem) => void;
};
type SheetProps = Conditions & {
  children?: React.ReactNode;
  lang: Lang;
  t: Translate;
  itemArt: (key: string) => string;
  onClose: () => void;
} & (
    | {
        owned?: false;
        preview?: false;
        item: CatalogItem;
        funds: Funds;
        onBuy: PurchaseProps['onBuy'];
      }
    | { owned?: false; preview: true; item: CatalogItem; funds?: never; onBuy?: never }
    | { owned: true; preview?: false; item: InventoryItem; funds?: never; onBuy?: never }
  );
import { useState } from 'react';
import { categories, implants, locations, market, surgeryFees } from '../../market.ts';
import {
  allowedLoss,
  amt,
  catalogPurchase,
  installedPrice,
  itemTitle,
  langIndex,
  rollLoss,
} from '../../rules.ts';
import Modal from '../../components/Modal.tsx';
import { ItemDescription } from './ItemDescription.tsx';
import { purchaseFunding } from './market-browser.ts';
import './market.css';

function specifications(entry: CatalogItem, lang: Lang, t: Translate) {
  const l = langIndex(lang),
    rows: [string, string | number][] = [];
  if (entry.humanity) {
    rows.push(
      [t('Hardware', 'Impianto'), amt(entry.price, lang) + ' eb'],
      [t('Surgery', 'Intervento'), amt(surgeryFees[entry.surgery ?? ''] ?? 0, lang) + ' eb'],
      [t('Humanity cost', 'Costo in Umanità'), entry.humanity],
    );
  }
  if (entry.sp)
    rows.push(
      [t('Protection', 'Protezione'), 'SP ' + entry.sp + ' · EV ' + entry.ev],
      [
        t('Coverage', 'Zone coperte'),
        (entry.areas ?? []).map((key) => locations[key][l]).join(', '),
      ],
    );
  if (entry.damage) rows.push([t('Damage', 'Danni'), entry.damage], ['ROF', entry.rate ?? '—']);
  if (entry.shots) rows.push([t('Capacity', 'Capacità'), entry.shots + ' ' + t('shots', 'colpi')]);
  if (entry.mu || entry.capacity)
    rows.push([t('Memory', 'Memoria'), (entry.mu ?? entry.capacity) + ' MU']);
  if (entry.requires) rows.push([t('Requires', 'Richiede'), market[entry.requires].label[l]]);
  if (implants[entry.key]) rows.push([t('Effect', 'Effetto'), implants[entry.key][l]]);
  return rows;
}

function Purchase({
  entry,
  funds,
  t,
  lang,
  onBuy,
  installationReason,
  humanity,
  carryOnly,
}: PurchaseProps) {
  const [loss, setLoss] = useState('roll');
  const results = allowedLoss(entry.humanity);
  const price = installedPrice(entry);
  const funding = purchaseFunding(entry.category, price, funds);
  const hc = loss === 'roll' ? Math.min(...results) : Number(loss);
  const reason =
    installationReason ??
    (funding.balance < 0
      ? t(
          `You need another ${amt(-funding.balance, lang)} eb for this purchase.`,
          `Per questo acquisto mancano ${amt(-funding.balance, lang)} eb.`,
        )
      : entry.humanity && humanity !== undefined && hc > 0 && hc >= humanity
        ? t(
            'This Humanity Cost would reduce Empathy to zero. Review your implants.',
            'Questo costo in Umanità porterebbe Empatia a zero. Rivedi gli impianti.',
          )
        : undefined);
  return (
    <div className="market-checkout">
      {carryOnly && (
        <p>
          {t(
            'The armor will be carried. Remove a worn layer before equipping it.',
            'La protezione sarà trasportata. Rimuovi uno strato indossato prima di equipaggiarla.',
          )}
        </p>
      )}
      {results.length > 1 && (
        <label className="field">
          {t('Humanity result', 'Risultato Umanità')}
          <select value={loss} onChange={(e) => setLoss(e.target.value)}>
            <option value="roll">{t('Roll on installation', 'Tira all’installazione')}</option>
            {results.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      {funding.credit > 0 && (
        <p>
          {t('Paid by employer', 'Coperto dal datore')}{' '}
          <strong>{amt(funding.credit, lang)} eb</strong>
        </p>
      )}
      <p className={funding.balance < 0 ? 'market-over' : ''}>
        {funding.balance < 0
          ? t('Over budget by', 'Oltre il saldo di')
          : t('Cash after purchase', 'Saldo dopo l’acquisto')}{' '}
        <strong>{amt(Math.abs(funding.balance), lang)} eb</strong>
      </p>
      <HintButton
        className="button primary"
        type="button"
        {...unavailable(reason)}
        onClick={() =>
          onBuy(
            catalogPurchase(
              entry,
              loss === 'roll' ? rollLoss(entry.humanity) : Number(loss),
              crypto.randomUUID(),
            ),
          )
        }
      >
        {t('Add to loadout', 'Aggiungi alla dotazione')} +
      </HintButton>
    </div>
  );
}

export function MarketItem({
  item,
  owned,
  preview,
  lang,
  t,
  itemArt,
  funds,
  onBuy,
  onClose,
  children,
  installationReason,
  humanity,
  carryOnly,
}: SheetProps) {
  const entry = market[item.key],
    l = langIndex(lang);
  const name = owned ? itemTitle(item, l) : entry.label[l];
  const price = owned ? item.price : installedPrice(entry);
  const iconKey =
    owned && item.key === 'custom' && item.iconKey && Object.hasOwn(market, item.iconKey)
      ? item.iconKey
      : item.key;
  const rows = entry ? specifications(entry, lang, t) : [];
  if (owned && item.hl) rows.push([t('Humanity lost', 'Umanità persa'), item.hl]);
  return (
    <Modal title={name} onClose={onClose} className="market-sheet" t={t}>
      <div className="market-item-head">
        <div className="market-item-image">
          <img src={itemArt(iconKey)} alt="" width="104" height="104" />
        </div>
        <div>
          <p>{categories[item.category]?.[l]}</p>
          <strong>
            {amt(price, lang)} <small>eb</small>
          </strong>
        </div>
      </div>
      {entry && <ItemDescription itemKey={entry.key} lang={lang} t={t} />}
      {owned && !entry && (
        <div className="market-manual-note">
          <h3>{t('Dossier notes', 'Note del dossier')}</h3>
          <p>{item.note || t('No description recorded.', 'Nessuna descrizione registrata.')}</p>
        </div>
      )}
      {rows.length > 0 && (
        <dl className="market-specs">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {owned && entry && item.note && <p className="market-manual-note">{item.note}</p>}
      {children}
      {!owned && !preview && (
        <Purchase {...{ entry, t, lang, funds, onBuy, installationReason, humanity, carryOnly }} />
      )}
    </Modal>
  );
}
