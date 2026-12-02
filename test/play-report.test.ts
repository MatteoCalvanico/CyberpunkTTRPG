import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDossier } from '../src/model/character.ts';
import { itemStatus, reportSkills } from '../src/play/report.ts';
import { sessionFor, setWounds } from '../src/play/session.ts';
import type { PlayItem } from '../src/play/session.ts';
import { catalogPurchase } from '../src/rules.ts';
import { market } from '../src/market.ts';

test('dossier skill rows retain unused IP for untrained skills and use the session attribute for checks', () => {
  const c = createDossier();
  c.role = 'solo';
  c.stats = { REF: 6 };
  c.career = { solo: { special: 4, handgun: 3 } };
  c.session = setWounds(sessionFor(c), 6);
  c.advancement = {
    general: 8,
    tracks: {
      'special:solo': { gained: 1, credit: { 10: 2 } },
      'special:netrunner': { gained: 1, credit: { 10: 99 } },
      handgun: { gained: 1, credit: { 10: 0 } },
      math: { gained: 0, credit: { 2: 4, 10: 1 } },
    },
  };
  const rows = new Map(reportSkills(c, 'en').map((row) => [row.id, row]));
  assert.equal(rows.size, 3);
  assert.equal(rows.get('special')?.label, 'Combat Sense');
  assert.equal(rows.get('special')?.rank, 5);
  assert.equal(rows.get('special')?.credit, 2);
  assert.equal(rows.get('handgun')?.base, 8);
  assert.equal(rows.get('math')?.rank, 0);
  assert.equal(rows.get('math')?.credit, 5);
  assert.equal(c.career.solo.handgun, 3);
});
test('equipment report distinguishes tracked zero rounds and damaged armor from reference capacity', () => {
  const en = (value: string) => value;
  const item: PlayItem = {
    ...catalogPurchase(market.flak, 0, 'test'),
    protection: { torso: 0 },
    condition: 'Damaged',
    note: 'Keep for repair',
  };
  assert.match(itemStatus(item, new Map(), 'en', en), /Torso 0 · Damaged · Keep for repair/);
  const sidearm = catalogPurchase(market.c13, 0, 'sidearm');
  assert.doesNotMatch(itemStatus(sidearm, new Map(), 'en', en), /Rounds loaded|Reserve rounds/);
  assert.match(
    itemStatus({ ...sidearm, ammo: 0, reserve: 2 }, new Map(), 'en', en),
    /Rounds loaded 0 · Reserve rounds 2/,
  );
});
