import test from 'node:test';
import assert from 'node:assert/strict';
import { market } from '../src/market.ts';
import { createDossier } from '../src/model/character.ts';
import { catalogPurchase, derived, finances } from '../src/rules.ts';
import {
  acquireItem,
  applySave,
  moveCash,
  releaseItem,
  sessionFor,
  sessionValues,
  setBaseStat,
  setWounds,
  setPlayItem,
  validateSession,
  woundState,
} from '../src/play/session.ts';
import { packCharacter, unpackCharacter } from '../src/archive.ts';
import { validateImportedCharacter } from '../src/import-validation.ts';

function prep() {
  const c = createDossier();
  c.role = 'solo';
  c.career = { solo: { special: 5 } };
  c.payday = 3;
  c.stats = { INT: 9, TECH: 6, BODY: 8, MA: 7, LUCK: 4, REF: 8, COOL: 7, EMP: 8, ATTR: 6 };
  c.inventory = [
    catalogPurchase(market['light-jacket'], 0, 'jacket'),
    catalogPurchase(market.kevlar, 0, 'vest'),
  ];
  return c;
}

test('first play session inherits the dossier, and obtaining or disposing of gear never revises creation', () => {
  const c = prep(),
    original = structuredClone(c),
    base = sessionFor(c),
    d = derived(c);
  assert.ok(validateSession(base));
  assert.equal(base.cash, finances(c).balance);
  assert.deepEqual(sessionValues(c, base).sp, d.armor.sp);
  assert.equal(sessionValues(c, base).stats.REF, d.ref);
  const added = acquireItem(base, catalogPurchase(market.lace, 5, 'install'), 500);
  assert.equal(added.cash, base.cash - 500);
  assert.equal(added.humanity, 75);
  assert.equal(sessionValues(c, added).stats.BODY, 10);
  const removed = releaseItem(added, 'install', 123, 'sale');
  assert.equal(removed.cash, base.cash - 377);
  assert.equal(removed.humanity, 75);
  assert.equal(sessionValues(c, removed).stats.BODY, 8);
  assert.deepEqual(c, original);
  assert.equal(c.session, undefined);
  assert.equal(base.items.length, 2);
  assert.equal(sessionFor({ ...c, session: added }), added);
});
test('stun/shock, death saves and wound effects use their separate printed thresholds', () => {
  const c = prep(),
    s = sessionFor(c),
    ref = sessionValues(c, s).stats.REF;
  const check = (w: number) => sessionValues(c, { ...s, wounds: w });
  assert.equal(check(0).wound.stun, null);
  assert.equal(check(4).stats.REF, ref);
  assert.equal(check(5).stats.REF, ref - 2);
  assert.equal(check(8).stats.INT, 9);
  assert.equal(check(9).stats.REF, Math.ceil(ref / 2));
  assert.equal(check(12).stats.COOL, 4);
  assert.equal(check(13).stats.REF, Math.ceil(ref / 3));
  assert.equal(check(13).stats.INT, 3);
  assert.equal(check(13).stats.TECH, 6);
  assert.deepEqual(woundState(13, 8), { band: 3, mortal: 0, stun: 5, death: 8 });
  assert.deepEqual(woundState(40, 8), { band: 9, mortal: 6, stun: -1, death: 2 });
  assert.equal(woundState(41, 8).stun, null);
  assert.equal(woundState(48, 8).death, 0);
  assert.equal(woundState(49, 8).death, null);
  assert.equal(applySave(s, 'stun', 6, 5).stunned, true);
  assert.equal(applySave({ ...s, stunned: true }, 'stun', 5, 5).stunned, false);
  assert.deepEqual(applySave(s, 'death', 5, 5).lastSave, { die: 5, kind: 'death', target: 5 });
});
test('recorded armor damage is per piece/location; toggling gear changes REF; Luck and EMP remain linked', () => {
  const c = prep(),
    s = sessionFor(c),
    base = sessionValues(c, s);
  const ablated = setPlayItem(s, 'jacket', { protection: { torso: 0 } });
  assert.equal(sessionValues(c, ablated).sp.torso, market.kevlar.sp);
  assert.equal(sessionValues(c, ablated).sp.armR, base.sp.armR);
  assert.equal(sessionValues(c, setPlayItem(ablated, 'jacket', { worn: false })).stats.REF, 8);
  const lowered = setBaseStat({ ...s, luckSpent: 3 }, 'LUCK', 2);
  assert.equal(sessionValues(c, lowered).luck, 0);
  assert.equal(sessionValues(c, { ...lowered, luckSpent: 0 }).luck, 2);
  assert.equal(sessionValues(c, { ...s, humanity: 70 }).stats.EMP, 7);
  assert.equal(sessionValues(c, { ...s, humanity: 70.5 }).stats.EMP, 8);
  assert.equal(setBaseStat({ ...s, humanity: 70.5 }, 'EMP', 9).humanity, 80.5);
});
test('cash entries, item changes, notes and campaign survive ZIP/CSV; validation rejects corrupt nested fields', async () => {
  const c = prep(),
    base = sessionFor(c);
  const funded = moveCash(
    { ...base, campaign: 'Città, Élan', notes: 'Prima\nriga', date: '2026-03-26' },
    25.55,
    ['Job fee', 'Compenso'],
    'pay',
  );
  const owned = acquireItem(funded, catalogPurchase(market.deck, 0, 'newdeck'), 0);
  const program = Object.values(market).find((x) => x.mu);
  assert.ok(program);
  const s = acquireItem(owned, { ...catalogPurchase(program, 0, 'prog'), deck: 'newdeck' }, 0);
  assert.equal(releaseItem(s, 'newdeck', 0, 'drop').items.find((i) => i.uid === 'prog')?.deck, '');
  const dossier = { ...c, session: s };
  const restored = await unpackCharacter(await packCharacter(dossier));
  assert.deepEqual(validateImportedCharacter(restored).session, s);
  assert.equal(moveCash(funded, 99, ['Duplicate', 'Duplicato'], 'pay'), funded);
  for (const broken of [
    { baseline: { ...s.baseline, REF: '8' } },
    { wounds: -1 },
    { items: [...s.items, s.items[0]] },
    { items: [{ ...s.items[0], protection: { torso: '12' } }] },
    { items: [{ ...s.items[0], ammo: -1 }] },
    { ledger: [{ id: 'p', label: ['ok', 'ok'], amount: null }] },
    { lastSave: { kind: 'stun', die: 11, target: 3 } },
    { reputation: 12 },
    { dead: 'false' },
  ]) {
    assert.equal(validateSession({ ...s, ...broken }), false);
  }
  assert.ok(validateSession(s));
});

test('stabilization holds through healing and ends on new damage; initiative respects implants, wounds and Solo advancement', () => {
  const c = prep(),
    base = sessionFor(c);
  const stabilized = { ...base, wounds: 19, stabilized: true };
  assert.equal(setWounds(stabilized, 17).stabilized, true);
  assert.equal(setWounds(stabilized, 20).stabilized, false);
  assert.equal(setWounds(stabilized, 12).stabilized, false);
  const boosted = acquireItem(base, catalogPurchase(market.kerenzikov2, 4, 'boost'), 0);
  const progress = {
    ...c,
    advancement: { general: 0, tracks: { 'special:solo': { gained: 1, credit: {} } } },
  };
  const v = sessionValues(progress, setWounds(boosted, 9));
  assert.equal(v.initiative, v.stats.REF + 6 + 2);
  assert.equal(v.stats.EMP, 8);
  assert.equal(v.stats.BODY, 8);
  assert.equal(v.btm, -3);
  assert.equal(v.carry, 80);
  assert.equal(v.run, 21);
  const tooMany = ['a', 'b'].reduce(
    (s, id) => acquireItem(s, catalogPurchase(market.metal, 0, id), 0),
    base,
  );
  assert.ok(sessionValues(c, tooMany).excessLayers.includes('torso'));
});
