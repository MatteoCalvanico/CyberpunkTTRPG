import type { Funds, MarketFilters } from '../src/features/rules/market-browser.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  browseCatalog,
  indexCatalog,
  initialFilters,
  purchaseFunding,
  startingFundsReady,
} from '../src/features/rules/market-browser.ts';
import { market } from '../src/market.ts';
import { itemDescriptions } from '../src/data/itemDescriptions.ts';

const funds = { balance: 100, allowance: 10000, covered: 9900 };
const index = indexCatalog(market, {
  goggles: {
    text: ['Protect eyes from bright light.', 'Protezione per gli occhi contro la luminosità.'],
  },
});

test('Multi-word search combines languages, name and description in any order, ignoring accents and punctuation', () => {
  const results = browseCatalog(
    index,
    { ...initialFilters, query: 'LiGhT, LUMINOSITA goggles' },
    funds,
    [],
  );
  assert.deepEqual(
    results.results.map((e) => e.key),
    ['goggles'],
  );
  assert.equal(results.counts.gear, 1);
});

test('Department counts reflect other filters even when another department is active', () => {
  const inventory = [{ key: 'goggles' }, { key: 'goggles' }, { key: 'kevlar' }];
  const result = browseCatalog(
    index,
    { ...initialFilters, owned: true, category: 'armor' },
    funds,
    inventory,
  );
  assert.deepEqual(
    result.results.map((e) => e.key),
    ['kevlar'],
  );
  assert.equal(result.counts.gear, 1);
  assert.equal(result.total, 2);
  assert.equal(result.amounts.get('goggles'), 2);
});

test('Price caps use installed prices and budget filters respect the remaining sponsor share', () => {
  assert.deepEqual(purchaseFunding('gear', 180, funds), { credit: 0, cash: 180, balance: -80 });
  assert.deepEqual(purchaseFunding('cyber', 180, funds), { credit: 100, cash: 80, balance: 20 });
  const filter: MarketFilters = {
    ...initialFilters,
    affordable: true,
    category: 'cyber',
    maxPrice: '200',
  };
  const keys = (budget: Funds) =>
    browseCatalog(index, filter, budget, []).results.map((e) => e.key);
  assert.ok(keys(funds).includes('chemskin'));
  assert.ok(!keys({ ...funds, covered: 10000 }).includes('chemskin'));
  assert.ok(!keys(funds).includes('filters')); // hardware 60 eb, surgery 500 eb.
  assert.equal(browseCatalog(index, { ...initialFilters, maxPrice: '0' }, funds, []).total, 0);
});

test('A draft opens with funds pending until both valid rolls are on file', () => {
  assert.equal(startingFundsReady({ payday: 6, jobRoll: null }), false);
  assert.equal(startingFundsReady({ payday: 0, jobRoll: 7 }), false);
  assert.equal(startingFundsReady({ payday: 3.5, jobRoll: 1 }), false);
  assert.equal(startingFundsReady({ payday: 6, jobRoll: 2 }), true);
});

test('The shipped search index includes Italian and English source summaries', () => {
  const fullIndex = indexCatalog(market, itemDescriptions);
  const hits = browseCatalog(
    fullIndex,
    { ...initialFilters, query: 'Occhiali WELDING' },
    funds,
    [],
  );
  assert.ok(hits.results.some((item) => item.key === 'goggles'));
});
