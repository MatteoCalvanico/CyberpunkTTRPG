import type { Character } from '../src/model/types.ts';
import type { InventoryItem } from '../src/model/rule-types.ts';
import { createDossier } from '../src/model/character.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rulesSummary,
  installBlock,
  wearBlock,
  roles,
  finances,
  derived,
  ruleIssues,
  skillTotals,
  skillLabel,
} from '../src/rules.ts';
import {
  assignFastDice,
  balancedStats,
  catalogPurchase,
  installedPrice,
  removePurchase,
  suggestedCareer,
} from '../src/rules.ts';
import { market, surgeryFees } from '../src/market.ts';

function character(role = 'solo') {
  const c: Character = {
    ...createDossier(),
    id: 'example',
    role,
    statMethod: 'cinematic',
    statPool: 50,
    payday: 3,
    jobRoll: 2,
  };
  c.stats = { INT: 7, REF: 8, TECH: 5, COOL: 5, ATTR: 5, LUCK: 5, MA: 5, BODY: 5, EMP: 5 };
  const selected = roles.find((r) => r.id === role);
  assert.ok(selected);
  const fixed = selected.career;
  const ids = ['special', ...fixed, ...(role === 'techie' ? c.techChoices : [])];
  c.career[role] = Object.fromEntries(ids.map((id, i) => [id, i === 0 ? 6 : i === 9 ? 2 : 4]));
  c.pickup = { botany: 7, plane: 8 };
  return c;
}
function buy(c: Character, key: string, hl = 0, extra: Partial<InventoryItem> = {}) {
  const item = market[key];
  const purchased: InventoryItem = {
    uid: 'item-' + c.inventory.length,
    key,
    price: item.price + (surgeryFees[item.surgery ?? ''] || 0),
    category: item.category,
    label: item.label,
    hl,
    worn: !!item.areas,
    ...extra,
  };
  c.inventory.push(purchased);
  return purchased;
}

test('all core roles spend separate budgets and have bilingual sheet data', () => {
  for (const role of roles) {
    const c = character(role.id);
    for (const lang of ['en', 'it'] as const) {
      for (const step of ['stats', 'skills', 'gear'] as const) {
        assert.deepEqual(ruleIssues(step, c, lang), []);
      }
      assert.ok(rulesSummary(c, lang).every((row) => row.every((x) => typeof x === 'string')));
    }
    assert.equal(finances(c).balance, role.pay[1]);
  }
});

test('fast stats retain the rolled multiset; random pool cannot underfund minima', () => {
  const c = character();
  c.statMethod = 'fast';
  c.statDice = Object.values(c.stats).filter((n): n is number => typeof n === 'number');
  assert.deepEqual(ruleIssues('stats', c, 'en'), []);
  c.stats.INT = 8;
  assert.ok(ruleIssues('stats', c, 'en').length);
  c.statMethod = 'random';
  c.statPool = 15;
  assert.ok(ruleIssues('stats', c, 'en').some((x) => x.includes('minimum')));
});

test('role changes preserve old investments without spending them in another career', () => {
  const c = character('netrunner');
  c.role = 'corporate';
  assert.equal(skillTotals(c).special, undefined);
  assert.ok(ruleIssues('skills', c, 'en').length);
  c.role = 'netrunner';
  assert.deepEqual(ruleIssues('skills', c, 'en'), []);
  c.pickup.basic = 1;
  assert.ok(ruleIssues('skills', c, 'en').some((x) => x.includes('incompatible')));
});

test('lifepath bonuses and injuries affect skills, pickup budget and cash', () => {
  const c = character();
  c.lifeEffects = { cash: 100, stats: { REF: -1 }, skills: { 'language:Italian': 8, notice: 2 } };
  assert.equal(skillTotals(c)['language:Italian'], 8);
  assert.equal(skillLabel('language:Korean', c, 'it'), 'Lingua · Coreano');
  assert.equal(skillLabel('language:Korean', c, 'en'), 'Language · Korean');
  assert.equal(skillTotals(c).notice, 6);
  assert.ok(ruleIssues('skills', c, 'en').length);
  c.pickup.plane = 7;
  assert.deepEqual(ruleIssues('skills', c, 'en'), []);
  assert.equal(finances(c).balance, 3100);
});

test('sponsor covers cyberware only and never becomes spendable cash', () => {
  const c = character();
  c.sponsor = 'corporate';
  assert.equal(finances(c).balance, 3000);
  buy(c, 'cyberarm', 4);
  buy(c, 'laptop');
  assert.equal(finances(c).covered, 5500);
  assert.equal(finances(c).balance, 2100);
  buy(c, 'cyberarm', 4);
  assert.equal(finances(c).covered, 10000);
  assert.equal(finances(c).balance, 1100);
  assert.equal(finances({ ...c, sponsor: '' }).balance, -8900);
  assert.equal(finances({ ...c, payday: 6 }).months, 2);
  assert.equal(finances({ ...c, payday: 1 }).months, 1);
});

test('armor stacks only on shared locations, with proportional SP and layer EV', () => {
  const c = character();
  buy(c, 'flak-pants');
  buy(c, 'light-jacket');
  assert.equal(derived(c).armor.ev, 1);
  buy(c, 'kevlar');
  assert.equal(derived(c).armor.ev, 2);
  assert.equal(derived(c).armor.sp.torso, 19);
  assert.equal(derived(c).armor.sp.legR, 20);
  assert.equal(derived(c).ref, 6);
  buy(c, 'skinweave', 3);
  assert.equal(derived(c).armor.ev, 2);
  assert.ok(derived(c).armor.sp.head === 12);
  buy(c, 'metal');
  assert.ok(ruleIssues('gear', c, 'en').some((x) => x.includes('hard armor')));
});

test('booster exclusivity, EMP boundary, pair of cyberlegs and required implants', () => {
  const c = character();
  c.sponsor = 'military';
  buy(c, 'processor', 2);
  buy(c, 'kerenzikov2', 5);
  assert.equal(derived(c).initiative, 16);
  assert.equal(derived(c).emp, 5);
  buy(c, 'sandevistan', 1);
  assert.ok(ruleIssues('gear', c, 'en').some((x) => x.includes('reflex booster')));
  c.inventory = c.inventory.filter((i) => i.key !== 'processor');
  assert.ok(ruleIssues('gear', c, 'en').some((x) => x.includes('base implant')));
  buy(c, 'cyberleg', 2);
  buy(c, 'cyberleg', 2);
  assert.equal(derived(c).leap, 8);
  c.inventory.push({
    key: 'custom',
    uid: 'extra',
    label: ['custom', 'custom'],
    category: 'cyber',
    price: 0,
    hl: 40,
  });
  assert.equal(derived(c).emp, 0);
  assert.ok(ruleIssues('gear', c, 'en').some((x) => x.includes('referee')));
});

test('deck memory applies to installed software; offline programs remain portable', () => {
  const c = character('netrunner');
  const deck = buy(c, 'deck-used');
  buy(c, 'soft-worm', 0, { deck: deck.uid });
  buy(c, 'soft-worm', 0, { deck: deck.uid });
  buy(c, 'soft-shield', 0, { deck: deck.uid });
  assert.ok(ruleIssues('gear', c, 'en').some((x) => x.includes('memory')));
  const card = c.inventory.at(-1);
  assert.ok(card);
  card.deck = '';
  assert.deepEqual(ruleIssues('gear', c, 'en'), []);
  c.inventory.shift();
  assert.ok(ruleIssues('gear', c, 'en').some((x) => x.includes('owned deck')));
});

test('balancing and fast-roll assignments preserve the creation budget and original rolls', () => {
  for (const budget of [18, 30, 50, 71, 90]) {
    const balanced = balancedStats(budget);
    assert.ok(balanced);
    const scores = Object.values(balanced);
    assert.equal(
      scores.reduce((a, b) => a + b, 0),
      budget,
    );
    assert.ok(scores.every((n) => n >= 2 && n <= 10));
  }
  assert.equal(balancedStats(17), null);
  const c = character();
  const dice = [3, 10, 4, 9, 5, 8, 6, 7, 7];
  Object.assign(c, assignFastDice(dice), { statMethod: 'fast' });
  assert.deepEqual(ruleIssues('stats', c, 'en'), []);
  assert.equal(assignFastDice([2, ...dice.slice(1)]), null);
});

test('quick career allocation and catalog purchases create valid v1 dossier fields', () => {
  const c = character('techie');
  const ranks = suggestedCareer(c);
  assert.ok(ranks);
  c.career.techie = ranks;
  assert.deepEqual(ruleIssues('skills', c, 'en'), []);
  const processor = catalogPurchase(market.processor, 4, 'implant-1');
  assert.equal(processor.price, installedPrice(market.processor));
  assert.equal(processor.hl, 4);
  const deck = catalogPurchase(market['deck-used'], 0, 'deck-1');
  const program = { ...catalogPurchase(market['soft-shield'], 0, 'program-1'), deck: deck.uid };
  const items = Object.freeze([
    Object.freeze(deck),
    Object.freeze(program),
    Object.freeze(processor),
  ]);
  const next = removePurchase(items, deck.uid);
  assert.deepEqual(next, [{ ...program, deck: '' }, processor]);
  assert.equal(items[1].deck, deck.uid);
});

test('the creator identifies unavailable implants and armor while permitting recovery', () => {
  const c = character();
  assert.match(installBlock(c.inventory, market.sandevistan, 'it') ?? '', /impianto base/);
  buy(c, 'processor', 2);
  assert.equal(installBlock(c.inventory, market.sandevistan, 'it'), undefined);
  buy(c, 'kerenzikov1', 1);
  assert.match(installBlock(c.inventory, market.sandevistan, 'en') ?? '', /one reflex booster/);
  assert.equal(installBlock(c.inventory, market.deck, 'en'), undefined);
  buy(c, 'metal');
  assert.match(wearBlock(derived(c).armor.byArea, market.metal, 'it') ?? '', /rigida/);
  c.inventory[c.inventory.length - 1].worn = false;
  assert.equal(wearBlock(derived(c).armor.byArea, market.metal, 'it'), undefined);
});
