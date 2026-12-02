import test from 'node:test';
import assert from 'node:assert/strict';
import { market } from '../src/market.ts';
import { itemDescriptions } from '../src/data/itemDescriptions.ts';

test('every catalog item has usable printed page references and consistent bilingual text', () => {
  assert.deepEqual(Object.keys(itemDescriptions).sort(), Object.keys(market).sort());
  for (const [id, { text, pages, hasProse }] of Object.entries(itemDescriptions)) {
    assert.equal(text.length, 2, id);
    assert.ok(
      text.every((language) => typeof language === 'string'),
      id,
    );
    assert.equal(typeof hasProse, 'boolean', id);
    assert.ok(
      text.every((language) => (hasProse ? language.trim().length > 0 : language === '')),
      id,
    );
    assert.ok(pages.length > 0, id);
    assert.ok(
      pages.every((page) => Number.isInteger(page) && page >= 1 && page <= 250),
      id,
    );
    assert.deepEqual(
      pages,
      [...new Set(pages)].sort((a, b) => a - b),
      id,
    );
  }
});

test('references distinguish model cards and table rows from individual descriptions', () => {
  const tableOnly = Object.keys(itemDescriptions).filter((key) => !itemDescriptions[key].hasProse);
  assert.deepEqual(
    tableOnly.sort(),
    ['pants', 'top', 'jacket', 'shoes', 'hotel', 'rent', 'foot', 'parraline', 'elysia'].sort(),
  );
  assert.deepEqual(itemDescriptions.elysia.pages, [133]);
  assert.deepEqual(itemDescriptions.pants.pages, [68]);
  assert.deepEqual(itemDescriptions.foot.pages, [79]);
});

test('descriptions refer to the passages on equipment, armor, cyberware, services and Net programs', () => {
  for (const [id, pages] of Object.entries({
    techscanner: [69],
    sleeping: [71],
    c13: [62],
    katana: [63],
    gunner: [67],
    'modem-link': [81, 82],
    'audio-edit': [88],
    trauma: [119, 120],
    trodes: [132, 134],
    'soft-code-cracker': [137],
    'soft-imp-i': [141],
  })) {
    assert.equal(itemDescriptions[id].hasProse, true, id);
    assert.deepEqual(itemDescriptions[id].pages, pages, id);
  }
});
