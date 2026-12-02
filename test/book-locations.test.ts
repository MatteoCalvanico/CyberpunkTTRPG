import test from 'node:test';
import assert from 'node:assert/strict';
import bookLocations from '../src/data/bookLocations.json' with { type: 'json' };
import { itemDescriptions } from '../src/data/itemDescriptions.ts';
import { market } from '../src/market.ts';

const locations: Record<string, { page: number; box: number[] }[]> = bookLocations;

test('local book coordinates cover the catalog and start on the first cited page', () => {
  assert.deepEqual(Object.keys(locations).sort(), Object.keys(market).sort());
  for (const [id, views] of Object.entries(locations)) {
    const { pages } = itemDescriptions[id];
    assert.ok(views.length > 0, id);
    assert.equal(views[0].page, pages[0], id);
    for (const view of views) {
      assert.ok(pages.includes(view.page), id);
      assert.deepEqual(Object.keys(view).sort(), ['box', 'page'], id);
      assert.equal(view.box.length, 4, id);
      assert.ok(
        view.box.every((n) => Number.isInteger(n) && n >= 0 && n <= 1000),
        id,
      );
      const [left, top, right, bottom] = view.box;
      assert.ok(left < right && top < bottom, id);
    }
  }
});

test('passages crossing a column or a page preserve reading order', () => {
  assert.deepEqual(
    locations['modem-link'].map((v) => v.page),
    [81, 82],
  );
  for (const id of ['lace', 'watch', 'subdermal', 'soft-killer-ii']) {
    const [opening, continuation] = locations[id];
    assert.equal(opening.page, continuation.page, id);
    assert.ok(opening.box[0] < continuation.box[0], id);
    assert.ok(opening.box[1] > continuation.box[1], id);
  }
});

test('tabular items retain their independent table or illustrated catalog references', () => {
  for (const id of [
    'pants',
    'top',
    'jacket',
    'shoes',
    'hotel',
    'rent',
    'foot',
    'parraline',
    'elysia',
  ]) {
    assert.equal(itemDescriptions[id].hasProse, false, id);
    assert.ok(
      locations[id].every((view) => Array.isArray(view.box)),
      id,
    );
  }
  for (const id of ['pants', 'top', 'jacket', 'shoes', 'hotel', 'rent']) {
    const [price, multiplier] = locations[id];
    assert.ok(price.box[3] < multiplier.box[1], id);
  }
  assert.ok(locations.elysia[0].box[2] < locations.parraline[0].box[0]);
});
