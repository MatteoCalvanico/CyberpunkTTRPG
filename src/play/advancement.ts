import { roles, skills } from '../rules-data.ts';
import { skillTotals } from '../rules.ts';
import { languageName } from '../story-data.ts';
import { isRecord, type Character } from '../model/types.ts';

// Each balance is specific to one skill. A teaching or study award retains
// its maximum teachable rank when combined with other awards.
export interface TrainingTrack {
  gained: number;
  credit: Record<string, number>;
}
export interface AdvancementState {
  general: number;
  tracks: Record<string, TrainingTrack>;
}
export type AwardSource = 'experience' | 'study' | 'teacher' | 'general';
export const maximumRank = 10;
const freshTrack = (): TrainingTrack => ({ gained: 0, credit: {} });
const integer = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
export const advancementFor = (c: Character): AdvancementState =>
  c.advancement ?? { general: 0, tracks: {} };

const specialties = new Set(['martial', 'language', 'expert', 'instrument']);
const martialStyles: Record<string, number> = {
  Aikido: 3,
  'Animal Kung Fu': 3,
  Boxing: 1,
  Capoeira: 3,
  'Choi Li Fut': 3,
  Judo: 1,
  Karate: 2,
  'Tae Kwon Do': 3,
  'Thai Kick Boxing': 4,
  Wrestling: 1,
};
export const martialNames = Object.keys(martialStyles);
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .trim();
const languageGroups: [number, string][] = [
  [2, 'Bantu,Fante,Ashanti,Kongo,Zulu,Swahili,Blackfolk'],
  [2, 'Lithuanian,Estonian,Latvian,Finnish'],
  [2, 'Gaelic,Welsh,Breton'],
  [2, 'Farsi'],
  [1, 'Danish,Dutch,English,German,Norwegian,Swedish,Yiddish'],
  [2, 'Greek'],
  [2, 'Japanese'],
  [2, 'Korean'],
  [2, 'Micronesian,Tagalog,Polynesian,Javanese,Malayan,Sudanese,Indonesian,Hawaiian'],
  [1, 'French,Italian,Spanish,Portuguese,Latin'],
  [1, 'Arabic,Hebrew'],
  [3, 'Burmese,Cantonese,Thai,Tibetan,Mandarin,Vietnamese'],
  [3, 'Bulgarian,Russian,Czech,Polish,Ukrainian,Slovak'],
];
export const languageNames = languageGroups.flatMap(([, langs]) => langs.split(','));
const languages = new Map<string, { name: string; family: number; multiplier: number }>();
languageGroups.forEach(([multiplier, names], family) => {
  for (const name of names.split(',')) {
    const language = { name, family, multiplier };
    const aliases = [name, languageName(name, 'it')];
    if (name === 'Ukrainian') aliases.push('Ukranian');
    for (const alias of aliases) languages.set(normalize(alias), language);
  }
});
export const canonicalLanguage = (name: string) =>
  languages.get(normalize(name))?.name ?? name.trim();
const martialDifficulties = new Map(
  Object.entries(martialStyles).map(([id, n]) => [normalize(id), n]),
);
martialDifficulties.set('capoeria', 3);
const weights: Record<string, number> = {
  gyro: 3,
  plane: 2,
  airship: 2,
  av: 3,
  stealth: 2,
  aerotech: 2,
  avtech: 3,
  basic: 2,
  deckdesign: 2,
  cybertech: 2,
  demolitions: 2,
  security: 2,
  gyrotech: 3,
  pharma: 2,
  weaponsmith: 2,
};

export function validTrackKey(key: string): boolean {
  const [base, ...tail] = key.split(':'),
    suffix = tail.join(':');
  if (base === 'special') return roles.some((role) => role.id === suffix);
  if (!Object.hasOwn(skills, base)) return false;
  return (
    tail.length === 0 ||
    (specialties.has(base) &&
      suffix.trim().length > 0 &&
      suffix.trim() === suffix &&
      key.length <= 1024 * 1024)
  );
}

export function validateAdvancement(value: unknown): value is AdvancementState | undefined {
  if (value === undefined) return true;
  if (!isRecord(value) || !integer(value.general) || !isRecord(value.tracks)) return false;
  return Object.entries(value.tracks).every(([key, row]) => {
    if (
      !validTrackKey(key) ||
      !isRecord(row) ||
      !integer(row.gained) ||
      row.gained > maximumRank ||
      !isRecord(row.credit)
    )
      return false;
    let total = 0;
    for (const [cap, n] of Object.entries(row.credit)) {
      if (!/^(?:[1-9]|10)$/.test(cap) || !integer(n)) return false;
      total += n;
      if (!Number.isSafeInteger(total)) return false;
    }
    return true;
  });
}
export function skillKey(c: Character, key: string) {
  return key === 'special' ? 'special:' + c.role : key;
}
const externalKey = (key: string) => (key.startsWith('special:') ? 'special' : key);
const ownTrack = (c: Character, key: string) =>
  validTrackKey(key) && (!key.startsWith('special:') || key === skillKey(c, 'special'));
export function getPlaySkills(c: Character): Record<string, number> {
  const base = skillTotals(c),
    totals = { ...base };
  for (const [key, track] of Object.entries(advancementFor(c).tracks)) {
    if (!track.gained || !ownTrack(c, key)) continue;
    const id = externalKey(key),
      initial = base[id] ?? 0;
    totals[id] = Math.max(initial, Math.min(maximumRank, initial + track.gained));
  }
  return totals;
}
export function specialRank(c: Character): number {
  return getPlaySkills(c).special ?? 0;
}
export function difficulty(key: string): number | null {
  const [base, ...tail] = key.split(':'),
    suffix = normalize(tail.join(':'));
  if (base === 'martial') return martialDifficulties.get(suffix) ?? null;
  if (base === 'language') return languages.get(suffix)?.multiplier ?? null;
  return weights[base] ?? 1;
}
export function nextCost(rank: number, multiplier: number | null): number | null {
  if (!integer(rank) || rank >= maximumRank) return null;
  if (rank === 0) return 10;
  return multiplier && integer(multiplier) ? rank * 10 * multiplier : null;
}
// Skills gained by using another language at half rank (p. 49) are not learned
// ranks and therefore cannot qualify a character for further discounts.
export function trainingPrice(key: string, known: Record<string, number>) {
  const rank = known[externalKey(key)] ?? 0;
  const normal = nextCost(rank, difficulty(key));
  const target = key.startsWith('language:') && languages.get(normalize(key.slice(9)));
  if (target && normal !== null) {
    for (const [otherKey, level] of Object.entries(known)) {
      if (level < 1 || !otherKey.startsWith('language:')) continue;
      const other = languages.get(normalize(otherKey.slice(9)));
      if (other && other.family === target.family && other.name !== target.name) {
        return { cost: normal - 1, related: other.name };
      }
    }
  }
  return { cost: normal, related: null };
}
export function availableFor(track: TrainingTrack | undefined, nextRank: number) {
  return Object.entries(track?.credit ?? {}).reduce(
    (sum, [cap, n]) => sum + (Number(cap) >= nextRank ? n : 0),
    0,
  );
}
export function teacherLimit(subject: number, teaching: number) {
  if (!integer(subject) || subject > 10 || !integer(teaching) || teaching > 10) return 0;
  return Math.min(subject, Math.floor((subject + teaching) / 2));
}
export type AdvanceError =
  'amount' | 'skill' | 'cap' | 'teacher' | 'credit' | 'cost' | 'prerequisite';
type Result = { state: AdvancementState; error?: never } | { state?: never; error: AdvanceError };
type Change =
  | { kind: 'reserve'; amount: number }
  | {
      kind: 'award';
      key: string;
      amount: number;
      source: AwardSource;
      teacherRank?: number;
      teaching?: number;
    }
  | { kind: 'raise'; key: string; refereeCost?: number }
  | { kind: 'correctGeneral'; balance: number }
  | { kind: 'correctSkill'; key: string; gained: number; cap: number; balance: number };

export function applyAdvancement(c: Character, change: Change): Result {
  return evaluateAdvancement(c, change, false);
}
export function advancementFailure(c: Character, change: Change) {
  return evaluateAdvancement(c, change, true).error;
}
function evaluateAdvancement(c: Character, change: Change, preview: boolean): Result {
  const state = advancementFor(c);
  if (change.kind === 'reserve' || change.kind === 'correctGeneral') {
    const next = change.kind === 'reserve' ? state.general + change.amount : change.balance;
    if (
      !integer(next) ||
      (change.kind === 'reserve' && (!integer(change.amount) || !change.amount))
    )
      return { error: 'amount' };
    return { state: { ...state, general: next } };
  }
  const key = skillKey(c, change.key);
  if (!ownTrack(c, key)) return { error: 'skill' };
  const all = getPlaySkills(c),
    id = externalKey(key),
    rank = all[id] ?? 0;
  const old = state.tracks[key] ?? freshTrack(),
    track = { ...old, credit: { ...old.credit } };
  let general = state.general;
  if (change.kind === 'correctSkill') {
    if (
      !integer(change.gained) ||
      change.gained > Math.max(0, 10 - (skillTotals(c)[id] ?? 0)) ||
      !integer(change.cap) ||
      change.cap < 1 ||
      change.cap > 10 ||
      !integer(change.balance)
    )
      return { error: 'amount' };
    track.gained = change.gained;
    track.credit[change.cap] = change.balance;
  } else {
    if (rank >= maximumRank) return { error: 'cap' };
    if (change.kind === 'award') {
      if (!integer(change.amount) || change.amount === 0) return { error: 'amount' };
      let cap = 10;
      if (change.source === 'study') cap = 2;
      if (change.source === 'teacher') {
        cap = teacherLimit(change.teacherRank ?? 0, change.teaching ?? 0);
        if (rank >= cap) return { error: 'teacher' };
      }
      if (rank >= cap) return { error: 'cap' };
      if (change.source === 'general') {
        if (general < change.amount) return { error: 'credit' };
        general -= change.amount;
      }
      track.credit[cap] = (track.credit[cap] ?? 0) + change.amount;
    } else {
      if (
        (key === 'physics' && (all.math ?? 0) < 4) ||
        (key === 'pharma' && (all.chemistry ?? 0) < 4)
      )
        return { error: 'prerequisite' };
      const cost = change.refereeCost ?? trainingPrice(key, all).cost;
      if (!integer(cost) || cost < 1) return { error: 'cost' };
      if (availableFor(track, rank + 1) < cost) return { error: 'credit' };
      let needed = cost;
      for (let cap = rank + 1; cap <= maximumRank && needed; cap++) {
        const spend = Math.min(needed, track.credit[cap] ?? 0);
        if (spend) track.credit[cap] -= spend;
        needed -= spend;
      }
      track.gained++;
    }
  }
  for (const cap of Object.keys(track.credit))
    if (track.credit[cap] === 0) delete track.credit[cap];
  if (!integer(availableFor(track, 0))) return { error: 'amount' };
  if (preview) return { state };
  const tracks = { ...state.tracks };
  if (track.gained || Object.keys(track.credit).length) tracks[key] = track;
  else delete tracks[key];
  return { state: { general, tracks } };
}
