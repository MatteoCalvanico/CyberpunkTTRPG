import { categories, locations, market } from '../market.ts';
import { isRecord } from '../model/types.ts';
import type { Character, Label } from '../model/types.ts';
import type { InventoryItem, StatId } from '../model/rule-types.ts';
import { specialRank } from './advancement.ts';
import { derived, finances, points, statIds } from '../rules.ts';
import { stats as statNames } from '../rules-data.ts';

export interface PlayItem extends InventoryItem {
  ammo?: number;
  reserve?: number;
  condition?: string;
  protection?: Record<string, number>;
}
export type SaveKind = 'stun' | 'death';
interface SaveResult {
  kind: SaveKind;
  die: number;
  target: number;
}
export interface Movement {
  id: string;
  label: Label;
  amount: number;
}
export interface SessionState {
  version: 1;
  campaign: string;
  sessionName: string;
  date: string;
  notes: string;
  contacts: string;
  reputation: number;
  reputationNote: string;
  baseline: Record<StatId, number>;
  wounds: number;
  stunned: boolean;
  stabilized: boolean;
  dead: boolean;
  luckSpent: number;
  humanity: number;
  cash: number;
  items: PlayItem[];
  ledger: Movement[];
  lastSave: SaveResult | null;
}

function statMap(get: (id: StatId) => number) {
  return Object.fromEntries(statIds.map((id) => [id, get(id)])) as Record<StatId, number>;
}

export function sessionFor(c: Character): SessionState {
  if (c.session) return c.session;
  return {
    version: 1,
    campaign: '',
    sessionName: '',
    date: '',
    notes: '',
    contacts: '',
    reputation: 0,
    reputationNote: '',
    wounds: 0,
    stunned: false,
    stabilized: false,
    dead: false,
    baseline: statMap((id) => Math.max(1, (c.stats[id] ?? 0) + (c.lifeEffects?.stats?.[id] ?? 0))),
    lastSave: null,
    luckSpent: 0,
    humanity: derived(c).humanity,
    cash: finances(c).balance,
    items: c.inventory.map((item) => ({ ...item })),
    ledger: [],
  };
}

// The printed stun table ends at Mortal 6; the death-save rule continues to Mortal 8 (pp. 102–105).
export function woundState(wounds: number, body: number) {
  const band = wounds <= 0 ? -1 : Math.floor((wounds - 1) / 4);
  const mortal = band >= 3 ? band - 3 : null;
  const stun = band >= 0 && band <= 9 ? body - band : null;
  const death = mortal !== null && mortal <= 8 ? body - mortal : null;
  return { band, mortal, stun, death };
}

export function setWounds(s: SessionState, wounds: number): SessionState {
  return { ...s, wounds, stabilized: wounds <= 12 || wounds > s.wounds ? false : s.stabilized };
}

export function itemArmor(item: Pick<PlayItem, 'key'>) {
  if (item.key === 'subdermal') return { max: 18, areas: ['torso'] };
  if (item.key === 'skinweave') return { max: 12, areas: Object.keys(locations) };
  const entry = market[item.key];
  return { max: entry?.sp ?? 0, areas: entry?.areas ?? [] };
}

function armorProtection(items: PlayItem[]) {
  const layers: PlayItem[] = [];
  for (const key of ['subdermal', 'skinweave']) {
    const implant = items.find((item) => item.key === key);
    if (implant) layers.push(implant);
  }
  layers.push(...items.filter((item) => item.worn && market[item.key]?.areas));
  const result: Record<string, number> = Object.fromEntries(
    Object.keys(locations).map((k) => [k, 0]),
  );
  for (const item of layers) {
    const { max, areas } = itemArmor(item);
    for (const area of areas) {
      const current = item.protection?.[area] ?? max;
      if (current <= 0) continue;
      const previous = result[area];
      const difference = Math.abs(previous - current);
      result[area] = !previous
        ? current
        : Math.max(current, previous) +
          [4, 8, 14, 20, 26].filter((limit) => difference <= limit).length;
    }
  }
  return result;
}

export function sessionValues(c: Character, state = sessionFor(c)) {
  const d = derived({
    ...c,
    stats: state.baseline,
    lifeEffects: { ...c.lifeEffects, stats: {} },
    inventory: state.items,
  });
  const all = { ...state.baseline, REF: d.ref, BODY: d.body, EMP: Math.ceil(state.humanity / 10) };
  const wound = woundState(state.wounds, all.BODY);
  if (wound.band === 1) all.REF -= 2;
  if (wound.band >= 2) {
    const divisor = wound.band === 2 ? 2 : 3;
    for (const id of ['REF', 'INT', 'COOL'] as const) all[id] = Math.ceil(all[id] / divisor);
  }
  const initiative =
    all.REF +
    d.initiative -
    d.ref +
    (c.role === 'solo' ? specialRank(c) - (points(c).special ?? 0) : 0);
  return {
    stats: all,
    wound,
    initiative,
    hasSandevistan: state.items.some((i) => i.key === 'sandevistan'),
    luck: Math.max(0, all.LUCK - state.luckSpent),
    sp: armorProtection(state.items),
    ev: d.armor.ev,
    excessLayers: Object.entries(d.armor.byArea)
      .filter(([, layers]) => layers.length > 3 || layers.filter((layer) => layer.hard).length > 1)
      .map(([area]) => area),
    btm: d.btm,
    run: d.run,
    leap: d.leap,
    vertical: d.vertical,
    carry: d.carry,
    lift: d.lift,
  };
}

export function setBaseStat(s: SessionState, id: StatId, amount: number): SessionState {
  return {
    ...s,
    baseline: { ...s.baseline, [id]: amount },
    ...(id === 'EMP' ? { humanity: s.humanity + (amount - s.baseline.EMP) * 10 } : {}),
    ...(id === 'LUCK' ? { luckSpent: Math.min(s.luckSpent, amount) } : {}),
  };
}

export function setPlayItem(s: SessionState, id: string, patch: Partial<PlayItem>): SessionState {
  return { ...s, items: s.items.map((item) => (item.uid === id ? { ...item, ...patch } : item)) };
}

export function moveCash(s: SessionState, amount: number, label: Label, id: string): SessionState {
  if (!amount || s.ledger.some((entry) => entry.id === id)) return s;
  const cash = Math.round((s.cash + amount) * 100) / 100;
  if (!Number.isFinite(amount) || !Number.isSafeInteger(Math.round(cash * 100))) return s;
  return { ...s, cash, ledger: [...s.ledger, { id, label, amount }] };
}

export function acquireItem(s: SessionState, item: PlayItem, paid: number): SessionState {
  if (s.items.some((other) => other.uid === item.uid) || !Number.isFinite(paid) || paid < 0)
    return s;
  const next = moveCash(s, -paid, item.label, item.uid);
  if (paid && next === s) return s;
  return { ...next, humanity: next.humanity - item.hl, items: [...next.items, item] };
}

export function releaseItem(
  s: SessionState,
  uid: string,
  proceeds: number,
  moveId: string,
): SessionState {
  const item = s.items.find((i) => i.uid === uid);
  if (!item || !Number.isFinite(proceeds) || proceeds < 0) return s;
  const next = moveCash(s, proceeds, item.label, moveId);
  if (proceeds && next === s) return s;
  return {
    ...next,
    items: next.items
      .filter((i) => i.uid !== uid)
      .map((i) => (i.deck === uid ? { ...i, deck: '' } : i)),
  };
}

export function applySave(
  s: SessionState,
  kind: SaveKind,
  die: number,
  target: number,
): SessionState {
  return {
    ...s,
    lastSave: { kind, die, target },
    ...(kind === 'stun' ? { stunned: die > target } : {}),
  };
}

const text = (v: unknown): v is string => typeof v === 'string';
const token = (v: unknown): v is string => text(v) && /^[a-zA-Z0-9_-]{1,100}$/.test(v);
const number = (
  v: unknown,
  min = -Number.MAX_SAFE_INTEGER,
  max = Number.MAX_SAFE_INTEGER,
): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const integer = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): v is number =>
  number(v, min, max) && Number.isSafeInteger(v);
const label = (v: unknown) => Array.isArray(v) && v.length === 2 && v.every(text);
function validItem(v: unknown) {
  if (
    !isRecord(v) ||
    !token(v.uid) ||
    !text(v.key) ||
    !(v.key === 'custom' || Object.hasOwn(market, v.key)) ||
    !text(v.category) ||
    !Object.hasOwn(categories, v.category) ||
    !label(v.label) ||
    !number(v.price, 0) ||
    !number(v.hl, 0) ||
    !(v.worn === undefined || typeof v.worn === 'boolean') ||
    !(v.deck == null || v.deck === '' || token(v.deck)) ||
    !(
      v.iconKey === undefined ||
      v.iconKey === 'custom' ||
      (text(v.iconKey) && Object.hasOwn(market, v.iconKey))
    )
  )
    return false;
  const armor = itemArmor({ key: v.key });
  return (
    [v.note, v.condition].every((x) => x === undefined || text(x)) &&
    [v.ammo, v.reserve].every((x) => x === undefined || integer(x)) &&
    (v.protection === undefined ||
      (isRecord(v.protection) &&
        Object.entries(v.protection).every(
          ([k, n]) => armor.areas.includes(k) && integer(n, 0, armor.max),
        )))
  );
}
function uniqueRows(v: unknown, key: string, check: (row: unknown) => boolean) {
  if (!Array.isArray(v)) return false;
  const ids = new Set<string>();
  return v.every((row: unknown) => {
    if (!isRecord(row) || !check(row)) return false;
    const id = row[key];
    if (!token(id) || ids.has(id)) return false;
    ids.add(id);
    return true;
  });
}
export function validateSession(v: unknown): v is SessionState {
  if (
    !isRecord(v) ||
    v.version !== 1 ||
    ![v.campaign, v.sessionName, v.date, v.notes, v.contacts, v.reputationNote].every(text) ||
    !integer(v.reputation, 0, 10) ||
    !isRecord(v.baseline) ||
    !integer(v.wounds) ||
    typeof v.stunned !== 'boolean' ||
    typeof v.stabilized !== 'boolean' ||
    typeof v.dead !== 'boolean' ||
    !integer(v.luckSpent) ||
    !number(v.humanity) ||
    !number(v.cash)
  )
    return false;
  if (!Object.keys(v.baseline).every((k) => Object.hasOwn(statNames, k))) return false;
  const baseline = v.baseline;
  if (!statIds.every((id) => integer(baseline[id], 1))) return false;
  const save = v.lastSave;
  if (
    save !== null &&
    !(
      isRecord(save) &&
      (save.kind === 'stun' || save.kind === 'death') &&
      integer(save.die, 1, 10) &&
      integer(save.target, -Number.MAX_SAFE_INTEGER)
    )
  )
    return false;
  return (
    uniqueRows(v.items, 'uid', validItem) &&
    uniqueRows(v.ledger, 'id', (row) => isRecord(row) && label(row.label) && number(row.amount))
  );
}
