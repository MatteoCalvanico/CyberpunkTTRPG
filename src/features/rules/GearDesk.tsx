import { HintButton } from '../../components/ControlHint.tsx';
import { unavailable } from '../../components/unavailable.ts';
import type { RulesProps } from './RulesStep.tsx';
import { useRef, useState } from 'react';
import { amt, finances, itemTitle, langIndex } from '../../rules.ts';
import { market } from '../../market.ts';
import { itemIcon } from '../../art/itemIcons.ts';
import { Armory } from './Armory.tsx';
import { Finances } from './Finances.tsx';
import { Loadout } from './Loadout.tsx';
import { initialFilters, startingFundsReady } from './market-browser.ts';

function Receipt({
  c,
  lang,
  t,
  itemArt = itemIcon,
}: Pick<RulesProps, 'c' | 'lang' | 't' | 'itemArt'>) {
  const f = finances(c),
    items = c.inventory,
    l = langIndex(lang),
    money = (n: number) => amt(n, lang) + ' eb';
  const recent = items.slice(-3),
    earlier = items.length - recent.length;
  const before = earlier ? items.slice(0, earlier).reduce((a, i) => a + i.price, 0) : 0;
  return (
    <section className="rules-receipt" aria-label={t('Purchase receipt', 'Scontrino acquisti')}>
      <div className="receipt-head">
        <h4>{t('Purchase receipt', 'Scontrino acquisti')}</h4>
        <small>
          {items.length} {items.length === 1 ? t('item', 'articolo') : t('items', 'articoli')}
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
                  item.key === 'custom' && item.iconKey && Object.hasOwn(market, item.iconKey)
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

export function GearDesk(props: RulesProps) {
  const { c, t, lang } = props,
    ready = startingFundsReady(c),
    funds = finances(c);
  const [filters, setFilters] = useState(initialFilters);
  const [view, setView] = useState(() => (ready ? 'market' : 'funds'));
  const fundsTab = useRef<HTMLButtonElement>(null),
    marketTab = useRef<HTMLButtonElement>(null),
    loadout = useRef<HTMLDivElement>(null);
  function openMarket() {
    setView('market');
    marketTab.current?.focus();
  }
  function openFunds() {
    setView('funds');
    fundsTab.current?.focus();
  }
  return (
    <div className="rules-layout gear-desk">
      <div
        className="market-workflow"
        role="group"
        aria-label={t('Equipment workbench', 'Banco del mercato')}
      >
        <button ref={fundsTab} aria-pressed={view === 'funds'} type="button" onClick={openFunds}>
          {t('Funds', 'Fondi')}
        </button>
        <HintButton
          ref={marketTab}
          {...unavailable(
            !ready &&
              t(
                'Record both starting D6 rolls under Funds to open the market.',
                'Registra entrambi i D6 iniziali in Fondi per aprire il mercato.',
              ),
          )}
          aria-pressed={view === 'market'}
          type="button"
          onClick={openMarket}
        >
          {t('Catalog & loadout', 'Catalogo e dotazione')}
        </HintButton>
      </div>
      {view === 'funds' ? (
        <>
          <Finances {...props} />
          <div className="market-progress">
            {!ready && (
              <p>
                {t(
                  'Set both dice to determine your starting funds.',
                  'Indica entrambi i dadi per determinare i fondi iniziali.',
                )}
              </p>
            )}
            <HintButton
              type="button"
              className="button primary"
              {...unavailable(
                !ready &&
                  t(
                    'Record both starting D6 rolls under Funds to open the market.',
                    'Registra entrambi i D6 iniziali in Fondi per aprire il mercato.',
                  ),
              )}
              onClick={openMarket}
            >
              {t('Open the market', 'Apri il mercato')} →
            </HintButton>
          </div>
        </>
      ) : (
        <>
          <section
            className="market-wallet"
            aria-label={t('Shopping budget', 'Budget per gli acquisti')}
          >
            <div>
              <small>{t('Cash remaining', 'Saldo residuo')}</small>
              <strong className={funds.balance < 0 ? 'market-over' : ''}>
                {ready ? amt(funds.balance, lang) + ' eb' : '—'}
              </strong>
            </div>
            {funds.allowance > 0 && (
              <div>
                <small>{t('Cyberware credit', 'Credito cyberware')}</small>
                <strong>{amt(funds.allowance - funds.covered, lang)} eb</strong>
              </div>
            )}
            <div className="market-shortcuts">
              <button type="button" className="rules-link" onClick={openFunds}>
                {ready ? t('Edit funds', 'Modifica fondi') : t('Set up funds', 'Determina i fondi')}
              </button>
              <button type="button" className="rules-link" onClick={() => loadout.current?.focus()}>
                {t('View loadout', 'Vai alla dotazione')} ({c.inventory.length}) ↓
              </button>
            </div>
          </section>
          <Armory {...props} {...{ funds, filters, setFilters }} />
          <div tabIndex={-1} ref={loadout} className="market-loadout">
            <Loadout {...props} />
          </div>
          <Receipt c={c} t={t} lang={lang} itemArt={props.itemArt} />
        </>
      )}
    </div>
  );
}
