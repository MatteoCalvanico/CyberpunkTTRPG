import { market } from '../../market.ts';
import { useState } from 'react';
import type { RulesProps } from './RulesStep.tsx';
import type { InventoryItem, CatalogItem } from '../../model/rule-types.ts';
import type { Funds, MarketFilters } from './market-browser.ts';
import { itemIcon } from '../../art/itemIcons.ts';
import { langIndex, derived, installBlock, wearBlock } from '../../rules.ts';
import { MarketItem } from './MarketItem.tsx';
import { Section } from './Controls.tsx';
import { EquipmentCatalog, ManualItem } from './EquipmentCatalog.tsx';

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
  const l = langIndex(lang);
  function buy(item: InventoryItem) {
    const entry = market[item.key];
    const worn = item.worn && entry && wearBlock(derived(c).armor.byArea, entry, lang);
    update({ inventory: [...c.inventory, worn ? { ...item, worn: false } : item] });
    setChosen(null);
    notice?.(t('Added to loadout', 'Aggiunto alla dotazione') + ' · ' + item.label[l]);
  }
  return (
    <Section
      title={t('Equipment catalog', 'Catalogo dotazioni')}
      reference="pp. 61–93, 133–143"
      className="market-catalog"
    >
      <EquipmentCatalog
        inventory={c.inventory}
        {...{ lang, t, itemArt, funds, filters, setFilters, page, setPage }}
        onInspect={setChosen}
      />
      <ManualItem
        key={filters.category}
        funds={funds}
        category={filters.category}
        lang={lang}
        t={t}
        onBuy={buy}
        itemArt={itemArt}
      />
      {chosen && (
        <MarketItem
          item={chosen}
          installationReason={installBlock(c.inventory, chosen, lang)}
          humanity={derived(c).humanity}
          carryOnly={!!wearBlock(derived(c).armor.byArea, chosen, lang)}
          {...{ lang, t, itemArt, funds }}
          onBuy={buy}
          onClose={() => setChosen(null)}
        />
      )}
    </Section>
  );
}
