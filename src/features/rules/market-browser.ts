import type { Category, CatalogItem, InventoryItem, RulesState } from '../../model/rule-types.ts';
import type { ItemReference } from '../../data/itemDescriptions.ts';
export interface MarketFilters {
  category: Category | '';
  query: string;
  maxPrice: string;
  affordable: boolean;
  owned: boolean;
}
export interface Funds {
  balance: number;
  allowance: number;
  covered: number;
}
import { categories, implants } from '../../market.ts';
import { installedPrice } from '../../rules.ts';

export const initialFilters: MarketFilters = Object.freeze({
  category: '',
  query: '',
  maxPrice: '',
  affordable: false,
  owned: false,
});

function searchable(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function indexCatalog(
  catalog: Record<string, CatalogItem>,
  descriptions: Record<string, Pick<ItemReference, 'text'>>,
) {
  return Object.values(catalog).map((entry) => ({
    entry,
    price: installedPrice(entry),
    text: searchable(
      [
        ...entry.label,
        ...categories[entry.category],
        ...(implants[entry.key] || []),
        ...(descriptions[entry.key]?.text || []),
      ].join(' '),
    ),
  }));
}

export function purchaseFunding(category: Category, price: number, funds: Funds) {
  const credit = category === 'cyber' ? Math.min(price, funds.allowance - funds.covered) : 0;
  return { credit, cash: price - credit, balance: funds.balance - (price - credit) };
}

export function browseCatalog(
  index: ReturnType<typeof indexCatalog>,
  filters: MarketFilters,
  funds: Funds,
  inventory: readonly Pick<InventoryItem, 'key'>[],
) {
  const amounts = new Map<string, number>();
  for (const item of inventory) amounts.set(item.key, (amounts.get(item.key) || 0) + 1);
  const words = searchable(filters.query).split(' ').filter(Boolean);
  const max = filters.maxPrice === '' ? Infinity : Number(filters.maxPrice);
  const counts = Object.fromEntries(Object.keys(categories).map((id) => [id, 0]));
  const results = [];
  let total = 0;
  for (const { entry, price, text } of index) {
    if (price > max || !words.every((word) => text.includes(word))) continue;
    if (filters.owned && !amounts.has(entry.key)) continue;
    if (filters.affordable && purchaseFunding(entry.category, price, funds).balance < 0) continue;
    counts[entry.category]++;
    total++;
    if (!filters.category || filters.category === entry.category) results.push(entry);
  }
  return { results, counts, amounts, total };
}

export function startingFundsReady(c: Pick<RulesState, 'payday' | 'jobRoll'>) {
  return [c.payday, c.jobRoll].every((n) => n !== null && Number.isInteger(n) && n >= 1 && n <= 6);
}
