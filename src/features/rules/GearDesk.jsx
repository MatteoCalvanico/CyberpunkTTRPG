import React, { useState } from 'react';
import { amt, finances, itemTitle, langIndex } from '../../rules.js';
import { market } from '../../market.js';
import { itemIcon } from '../../art/itemIcons.js';
import { Armory } from './Armory.jsx';
import { Finances } from './Finances.jsx';
import { Loadout } from './Loadout.jsx';

function Receipt({ c, lang, t, itemArt = itemIcon }) {
  const f = finances(c),
    items = c.inventory,
    l = langIndex(lang),
    money = (n) => amt(n, lang) + ' eb';
  const recent = items.slice(-3),
    earlier = items.length - recent.length;
  const before = earlier ? items.slice(0, earlier).reduce((a, i) => a + i.price, 0) : 0;
  return (
    <section className="rules-receipt" aria-label={t('Purchase receipt', 'Scontrino acquisti')}>
      <div className="receipt-head">
        <h4>{t('Purchase receipt', 'Scontrino acquisti')}</h4>
        <small>
          {items.length} {t('items', 'articoli')}
        </small>
      </div>
      <dl>
        {earlier > 0 && (
          <div>
            <dt>
              {t('Previous items', 'Articoli precedenti')} ×{earlier}
            </dt>
            <dd>{money(before)}</dd>
          </div>
        )}
        {recent.map((item) => (
          <div key={item.uid}>
            <dt>
              <img
                alt=""
                width="20"
                height="20"
                src={itemArt(
                  item.key === 'custom' && Object.hasOwn(market, item.iconKey)
                    ? item.iconKey
                    : item.key,
                )}
              />
              {itemTitle(item, l)}
            </dt>
            <dd>{money(item.price)}</dd>
          </div>
        ))}
        <div className="receipt-subtotal">
          <dt>{t('Total purchases', 'Totale acquisti')}</dt>
          <dd>{money(f.spent)}</dd>
        </div>
        {f.covered > 0 && (
          <div>
            <dt>{t('Paid by employer', 'Coperto dal datore')}</dt>
            <dd>−{money(f.covered)}</dd>
          </div>
        )}
        <div>
          <dt>{t('Starting cash + lifepath', 'Fondi iniziali + percorso di vita')}</dt>
          <dd>{money(f.starting + f.adjustment)}</dd>
        </div>
        <div className={'receipt-balance' + (f.balance < 0 ? ' over' : '')}>
          <dt>{t('Cash remaining', 'Saldo residuo')}</dt>
          <dd>{money(f.balance)}</dd>
        </div>
      </dl>
    </section>
  );
}

export function GearDesk(props) {
  const { c, t, lang } = props,
    [view, setView] = useState('catalog');
  const pages = [
    ['catalog', t('Catalog', 'Catalogo')],
    ['loadout', t('Loadout', 'Dotazione') + ' (' + c.inventory.length + ')'],
    ['funds', t('Funds', 'Fondi')],
  ];
  return (
    <div className="rules-layout gear-desk">
      <div
        className="rules-modes gear-modes"
        role="group"
        aria-label={t('Equipment workbench', 'Banco del mercato')}
      >
        {pages.map(([id, label]) => (
          <button type="button" key={id} aria-pressed={id === view} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>
      {view !== 'funds' && (!c.payday || !c.jobRoll) && (
        <div className="rules-funds-call">
          <span>
            {t('Starting pay has not been rolled.', 'I fondi iniziali sono ancora da determinare.')}
          </span>
          <button className="rules-link" type="button" onClick={() => setView('funds')}>
            {t('Set up funds', 'Determina i fondi')} →
          </button>
        </div>
      )}
      {view === 'catalog' ? (
        <Armory {...props} />
      ) : view === 'funds' ? (
        <Finances {...props} />
      ) : (
        <Loadout {...props} />
      )}
      <Receipt c={c} t={t} lang={lang} itemArt={props.itemArt} />
    </div>
  );
}
