import type { StatId, RulesState, InventoryItem, CatalogItem } from './model/rule-types.ts';
import type { Character, Label, Lang, StepId, Translate } from './model/types.ts';
import { stats, skills, roles } from './rules-data.ts';
import { languageName } from './story-data.ts';
import { locations, market, surgeryFees, implants } from './market.ts';
export { roles };

export const statIds = Object.keys(stats) as StatId[];
const value = (x: unknown) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const sum = (list: readonly unknown[]) => list.reduce<number>((total, x) => total + value(x), 0);
export const langIndex = (lang: Lang): 0 | 1 => (lang === 'it' ? 1 : 0);
export const die = (sides: number) => 1 + Math.floor(Math.random() * sides);
export const amt = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === 'it' ? 'it-IT' : 'en-US', { maximumFractionDigits: 2 }).format(n);
export const roleFor = (c: Character) => roles.find((role) => role.id === c.role);
export const points = (c: Character) => c.career?.[c.role] || {};
const inventory = (c: Character) => (Array.isArray(c.inventory) ? c.inventory : []);
const knownStat = (c: Character, id: StatId) =>
  Math.max(1, value(c.stats?.[id]) + value(c.lifeEffects?.stats?.[id]));
const hasRank = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;
const skillBase = (id: string) => id.split(':')[0];
export const techniques = Object.keys(skills).filter(
  (id) => skills[id].stat === 'TECH' && !['basic', 'cybertech', 'electronics'].includes(id),
);
export const sponsors: Record<string, Label> = {
  military: ['Covert military service', 'Servizio militare segreto'],
  syndicate: ['Organized crime', 'Crimine organizzato'],
  corporate: ['Corporation', 'Corporazione'],
};
export function initialRules(): RulesState {
  return {
    statMethod: 'random',
    statPool: null,
    statDice: [],
    stats: Object.fromEntries(statIds.map((id) => [id, 2])),
    career: {},
    pickup: {},
    soloStyle: 'brawl',
    martialStyle: '',
    techChoices: ['weaponsmith', 'aerotech', 'security'],
    payday: null,
    jobRoll: null,
    sponsor: '',
    sponsorTerms: '',
    inventory: [],
  };
}

export function careerIds(c: Character) {
  const role = roleFor(c);
  if (!role) return [];
  let list = role.career;
  if (role.id === 'solo' && c.soloStyle === 'martial') {
    const suffix = String(c.martialStyle || '').trim();
    list = list.map((id) => (id === 'brawl' ? (suffix ? 'martial:' + suffix : 'martial') : id));
  }
  if (role.id === 'techie')
    list = [
      ...list,
      ...(Array.isArray(c.techChoices) ? c.techChoices : []).filter((id) =>
        techniques.includes(id),
      ),
    ];
  return ['special', ...new Set(list)];
}

export function skillLabel(id: string, c: Character, lang: Lang) {
  const l = langIndex(lang);
  if (id === 'special')
    return roleFor(c)?.special[l] || (l ? 'Abilità speciale' : 'Special ability');
  const [base, ...tail] = id.split(':');
  const label = skills[base]?.label[l] || base;
  const specialty = tail.join(':');
  return specialty
    ? label + ' · ' + (base === 'language' ? languageName(specialty, lang) : specialty)
    : label;
}

export function skillTotals(c: Character) {
  const result: Record<string, number> = {};
  const add = (id: string, n: number | null | undefined) => {
    if (n) result[id] = value(result[id]) + value(n);
  };
  const active = careerIds(c);
  for (const id of active) add(id, points(c)[id]);
  for (const [id, n] of Object.entries(c.pickup || {})) if (!active.includes(id)) add(id, n);
  for (const [id, n] of Object.entries(c.lifeEffects?.skills || {})) add(id, n);
  return result;
}

export function purchasePoints(c: Character) {
  return value(c.stats?.INT) && value(c.stats?.REF) ? knownStat(c, 'INT') + knownStat(c, 'REF') : 0;
}
export function statBudget(c: Character) {
  return c.statMethod === 'fast' ? sum(c.statDice || []) : c.statPool;
}
function salary(c: Character) {
  const n = points(c).special;
  return hasRank(n, 1, 10) ? roleFor(c)?.pay[Math.max(0, n - 5)] || 0 : 0;
}
export function finances(c: Character) {
  const perMonth = salary(c);
  // p. 25: divide the die roll first, round down with a minimum modified roll of 1.
  const months = hasRank(c.payday, 1, 6) ? Math.max(1, Math.floor(c.payday / 3)) : 0;
  const starting = perMonth * months;
  const adjustment = value(c.lifeEffects?.cash);
  const spent = sum(inventory(c).map((i) => i.price));
  // The employer provides up to 10,000 eb in cybernetics, never as spendable cash.
  const allowance = Object.hasOwn(sponsors, c.sponsor) ? 10000 : 0;
  const cyberCost = sum(
    inventory(c)
      .filter((i) => (market[i.key]?.category || i.category) === 'cyber')
      .map((i) => i.price),
  );
  const covered = Math.min(allowance, cyberCost);
  return {
    perMonth,
    months,
    starting,
    adjustment,
    spent,
    allowance,
    covered,
    balance: starting + adjustment - spent + covered,
  };
}

function armorData(c: Character) {
  const worn = inventory(c)
    .filter((i) => i.worn && market[i.key]?.areas)
    .map((i) => market[i.key]);
  const implanted: { sp: number; areas: string[]; noLayerPenalty?: boolean; hard?: boolean }[] = [];
  if (inventory(c).some((i) => i.key === 'subdermal')) implanted.push({ sp: 18, areas: ['torso'] });
  if (inventory(c).some((i) => i.key === 'skinweave'))
    implanted.push({ sp: 12, areas: Object.keys(locations), noLayerPenalty: true });
  const armor = [
    ...implanted,
    ...worn.map((entry) => ({
      sp: entry.sp ?? 0,
      areas: entry.areas ?? [],
      hard: entry.hard,
      noLayerPenalty: false,
    })),
  ];
  const byArea = Object.fromEntries(
    Object.keys(locations).map((k) => [k, armor.filter((i) => i.areas.includes(k))]),
  );
  const layers = Math.max(
    0,
    ...Object.values(byArea).map((group) => group.filter((i) => !i.noLayerPenalty).length),
  );
  const ev = sum(worn.map((i) => i.ev)) + (layers * (layers - 1)) / 2;
  const combined = (a: number, b: number) => {
    if (!a) return b;
    const d = Math.abs(a - b);
    const bonus = [4, 8, 14, 20, 26].filter((limit) => d <= limit).length;
    return Math.max(a, b) + bonus;
  };
  return {
    ev,
    byArea,
    sp: Object.fromEntries(
      Object.entries(byArea).map(([k, group]) => [k, group.reduce((a, i) => combined(a, i.sp), 0)]),
    ),
  };
}

export function derived(c: Character) {
  const hc = sum(inventory(c).map((i) => i.hl));
  const emp = knownStat(c, 'EMP');
  const body = knownStat(c, 'BODY') + (inventory(c).some((i) => i.key === 'lace') ? 2 : 0);
  const run = knownStat(c, 'MA') * 3;
  const armor = armorData(c);
  const ref = Math.max(1, knownStat(c, 'REF') - armor.ev);
  const boost = inventory(c).some((i) => i.key === 'kerenzikov2')
    ? 2
    : inventory(c).some((i) => i.key === 'kerenzikov1')
      ? 1
      : 0;
  const pairedLegs = inventory(c).filter((i) => i.key === 'cyberleg').length >= 2;
  return {
    hc,
    humanity: emp * 10 - hc,
    emp: emp - Math.floor(hc / 10),
    body,
    run,
    leap: pairedLegs ? 8 : Math.max(1, Math.floor(run / 4)),
    vertical: pairedLegs ? 6 : null,
    carry: body * 10,
    lift: body * 40,
    save: body,
    btm: body > 10 ? -5 : body === 10 ? -4 : body >= 8 ? -3 : body >= 5 ? -2 : body >= 3 ? -1 : 0,
    ref,
    armor,
    initiative: ref + boost + (c.role === 'solo' ? value(points(c).special) : 0),
  };
}

export function allowedLoss(formula?: string) {
  if (!formula) return [0];
  if (!String(formula).includes('D')) return [Number(formula)];
  const [count, divisor] = String(formula).split('D6');
  const n = Number(count),
    half = divisor === '/2';
  const offset = divisor.startsWith('+') ? Number(divisor) : 0;
  return [
    ...new Set(
      Array.from({ length: 5 * n + 1 }, (_, i) =>
        half ? Math.max(1, Math.floor((i + n) / 2)) : i + n + offset,
      ),
    ),
  ];
}
export function rollLoss(formula?: string) {
  if (!formula?.includes('D')) return Number(formula || 0);
  const [count, divisor] = formula.split('D6');
  const rolled = sum(Array.from({ length: Number(count) }, () => die(6)));
  if (divisor === '/2') return Math.max(1, Math.floor(rolled / 2));
  return rolled + (divisor.startsWith('+') ? Number(divisor) : 0);
}
function matchingDice(c: Character) {
  const rolled = c.statDice || [];
  return (
    rolled.length === 9 &&
    rolled.every((n) => hasRank(n, 3, 10)) &&
    statIds
      .map((id) => c.stats?.[id])
      .sort((a, b) => value(a) - value(b))
      .join(',') === [...rolled].sort((a, b) => a - b).join(',')
  );
}

// Use the same installation constraints for the final review and the market.
function countHardware(items: readonly InventoryItem[], added?: CatalogItem) {
  const counts = new Map<string, number>();
  let optics = 0;
  function count(key: string) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (market[key]?.requires === 'eye') optics++;
  }
  for (const item of items) count(item.key);
  if (added) count(added.key);
  return { counts, optics };
}
function implantIssue(key: string, hardware: ReturnType<typeof countHardware>, lang: Lang) {
  const { counts, optics } = hardware;
  const n = (k: string) => counts.get(k) ?? 0;
  const entry = market[key];
  const l = langIndex(lang);
  if (entry?.requires && !n(entry.requires)) {
    const base = market[entry.requires].label[l];
    return lang === 'en'
      ? `Install the base implant first: ${base}.`
      : `Installa prima l’impianto base: ${base}.`;
  }
  if (entry?.requires === 'eye' && optics > 4 * n('eye'))
    return [
      'Each cyberoptic supports four options. Free an option slot first.',
      'Ogni cyberocchio supporta quattro opzioni. Libera prima uno spazio.',
    ][l];
  if (key === 'eye' && n(key) > 2)
    return [
      'Both cyberoptic mounts are occupied.',
      'Entrambi gli innesti per cyberocchi sono occupati.',
    ][l];
  if (
    ['processor', 'lace', 'skinweave', 'subdermal', 'audio', 'shoulders'].includes(key) &&
    n(key) > 1
  )
    return [
      `Only one ${entry.label[0]} can be installed.`,
      `Puoi installare una sola unità di ${entry.label[1]}.`,
    ][l];
  const boosters = ['kerenzikov1', 'kerenzikov2', 'sandevistan'];
  if (boosters.includes(key) && sum(boosters.map(n)) > 1)
    return [
      'Only one reflex booster system can be installed (p. 81).',
      'Puoi installare un solo sistema di potenziamento dei riflessi (p. 81).',
    ][l];
  if (key === 'cyberarm' && n(key) > 2 + 2 * Math.min(1, n('shoulders')))
    return [
      'All available cyberarm mounts are occupied.',
      'Tutti gli innesti per braccia cibernetiche sono occupati.',
    ][l];
  if (key === 'cyberleg' && n(key) > 2)
    return [
      'Both cyberleg mounts are occupied.',
      'Entrambi gli innesti per gambe cibernetiche sono occupati.',
    ][l];
  if (['hand', 'hand-tool'].includes(key) && n('hand') + n('hand-tool') > n('cyberarm'))
    return [
      'Each cyberarm supports one hand attachment.',
      'Ogni braccio cibernetico supporta una sola mano.',
    ][l];
  if (['foot', 'foot-tool'].includes(key) && n('foot') + n('foot-tool') > n('cyberleg'))
    return [
      'Each cyberleg supports one foot attachment.',
      'Ogni gamba cibernetica supporta un solo piede.',
    ][l];
}
export function installBlock(items: readonly InventoryItem[], entry: CatalogItem, lang: Lang) {
  return entry.category === 'cyber'
    ? implantIssue(entry.key, countHardware(items, entry), lang)
    : undefined;
}
export function wearBlock(
  areas: ReturnType<typeof armorData>['byArea'],
  entry: CatalogItem,
  lang: Lang,
) {
  const l = langIndex(lang);
  for (const id of entry.areas ?? []) {
    const zone = areas[id] ?? [],
      where = locations[id][l];
    if (zone.length >= 3)
      return [
        `${where} already has three armor layers.`,
        `${where} ha già tre strati di protezione.`,
      ][l];
    if (entry.hard && zone.some((i) => i.hard))
      return [`${where} already has hard armor.`, `${where} ha già una protezione rigida.`][l];
  }
}
export function ruleIssues(step: StepId, c: Character, lang: Lang) {
  const l = langIndex(lang),
    issues: string[] = [];
  const issue = (en: string, it: string) => issues.push(l ? it : en);
  if (step === 'stats') {
    if (!['random', 'fast', 'cinematic'].includes(c.statMethod))
      issue('Choose a generation method.', 'Scegli un metodo di generazione.');
    if (statIds.some((id) => !hasRank(c.stats?.[id], 2, 10)))
      issue(
        'Every initial attribute needs an integer from 2 to 10.',
        'Ogni caratteristica iniziale richiede un valore intero da 2 a 10.',
      );
    if (c.statMethod === 'fast') {
      if (!matchingDice(c))
        issue(
          'Record nine fast rolls and assign each result once.',
          'Registra nove tiri rapidi e assegna ogni risultato una volta.',
        );
    } else {
      const min = c.statMethod === 'random' ? 9 : 18;
      if (!hasRank(c.statPool, min, 90))
        issue('Record the point budget.', 'Registra il totale dei punti.');
      else if (c.statPool < 18)
        issue(
          'This roll cannot cover the nine minimum scores. Consult the referee or roll again.',
          'Il tiro non copre il minimo delle nove caratteristiche. Consulta l’arbitro o ritira.',
        );
      else if (sum(statIds.map((id) => c.stats?.[id])) !== c.statPool)
        issue(
          'Assign exactly the available character points.',
          'Distribuisci tutti e soli i punti caratteristica disponibili.',
        );
    }
  }
  if (step === 'skills') {
    const ids = careerIds(c),
      active = points(c),
      picks = Object.entries(c.pickup || {}).filter(([, n]) => value(n) !== 0);
    if (!roleFor(c)) issue('Choose your role first.', 'Scegli prima il ruolo.');
    if (ids.length !== 10)
      issue(
        'Select ten distinct career skills, including the special ability.',
        'Seleziona dieci abilità di carriera distinte, inclusa quella speciale.',
      );
    if (c.role === 'solo' && c.soloStyle === 'martial' && !String(c.martialStyle || '').trim())
      issue('Name your martial art.', 'Indica lo stile di arte marziale.');
    if (ids.some((id) => !hasRank(active[id] ?? 0, 0, 10)) || !hasRank(active.special, 1, 10))
      issue(
        'Set career ranks from 0 to 10 and the special ability from 1 to 10.',
        'Assegna valori da 0 a 10 alle abilità di carriera e da 1 a 10 a quella speciale.',
      );
    if (sum(ids.map((id) => active[id])) !== 40)
      issue('Distribute all 40 career points.', 'Distribuisci tutti i 40 punti di carriera.');
    if (
      picks.some(
        ([id, n]) =>
          !Object.hasOwn(skills, skillBase(id)) || !hasRank(n, 1, 10) || ids.includes(id),
      )
    )
      issue(
        'Adjust incompatible pickup skills and keep each purchased rank within 1–10.',
        'Correggi le abilità personali incompatibili e assegna livelli da 1 a 10.',
      );
    if (sum(picks.map(([, n]) => n)) !== purchasePoints(c))
      issue(
        'Allocate the pickup budget from INT + REF.',
        'Distribuisci i punti personali ottenuti da INT + REF.',
      );
  }
  if (step === 'gear') {
    if (!salary(c))
      issue(
        'Set your role and special ability to determine your salary.',
        'Imposta il ruolo e l’abilità speciale per determinare la paga.',
      );
    if (!hasRank(c.payday, 1, 6) || !hasRank(c.jobRoll, 1, 6))
      issue('Record both starting D6 rolls.', 'Registra entrambi i D6 iniziali.');
    if (finances(c).balance < 0)
      issue(
        'Your purchases exceed your available funds.',
        'Gli acquisti superano i fondi disponibili.',
      );
    if (derived(c).emp <= 0)
      issue(
        'At zero Empathy this character passes to the referee. Review the implants.',
        'A Empatia zero il personaggio passa all’arbitro. Verifica gli impianti.',
      );
    const items = inventory(c),
      decks = new Map<string, { index: number; capacity: number }>(),
      usedBy = new Map<string, number>();
    items.forEach((i, index) => {
      if (market[i.key]?.capacity)
        decks.set(i.uid, { index, capacity: market[i.key].capacity || 0 });
      if (i.deck) usedBy.set(i.deck, (usedBy.get(i.deck) || 0) + value(market[i.key]?.mu));
    });
    const hardware = countHardware(items);
    const problems = new Set<string>();
    for (const key of hardware.counts.keys()) {
      const problem = implantIssue(key, hardware, lang);
      if (problem) problems.add(problem);
    }
    issues.push(...problems);
    if (
      items.some(
        (i) =>
          !Array.isArray(i.label) ||
          typeof i.price !== 'number' ||
          !Number.isFinite(i.price) ||
          i.price < 0 ||
          typeof i.hl !== 'number' ||
          !Number.isFinite(i.hl) ||
          i.hl < 0,
      )
    )
      issue(
        'An inventory entry has an invalid name, price or Humanity Cost.',
        'Una voce dell’inventario ha nome, prezzo o costo in Umanità non valido.',
      );
    if (
      items.some((i) => {
        const entry = market[i.key];
        return (
          entry &&
          (entry.category !== i.category ||
            i.price !== entry.price + (surgeryFees[entry.surgery ?? ''] || 0) ||
            (!entry.humanity && i.hl !== 0))
        );
      })
    )
      issue(
        'A standard item differs from its catalog entry. Record a table-approved variation as a custom item.',
        'Una voce standard differisce dal catalogo. Registra le varianti concordate al tavolo come voci personalizzate.',
      );
    if (
      items.some(
        (i) => market[i.key]?.humanity && !allowedLoss(market[i.key].humanity).includes(i.hl),
      )
    )
      issue(
        'Check the recorded Humanity Cost against the implant dice.',
        'Controlla il costo in Umanità registrato rispetto ai dadi dell’impianto.',
      );
    if (
      Object.values(armorData(c).byArea).some(
        (list) => list.length > 3 || list.filter((x) => x.hard).length > 1,
      )
    )
      issue(
        'Each body location permits up to three layers and one hard armor.',
        'Ogni zona del corpo ammette fino a tre strati e una protezione rigida.',
      );
    for (const [id, deck] of decks) {
      if ((usedBy.get(id) || 0) > deck.capacity)
        issue(
          'Deck ' + (deck.index + 1) + ' exceeds its memory.',
          'Il deck ' + (deck.index + 1) + ' supera la memoria disponibile.',
        );
    }
    if ([...usedBy.keys()].some((id) => !decks.has(id)))
      issue(
        'Choose an owned deck or store the program offline.',
        'Scegli un deck posseduto o conserva il programma offline.',
      );
  }
  return issues;
}

export function itemTitle(i: InventoryItem, l: 0 | 1) {
  return Array.isArray(i.label) ? String(i.label[l] || i.label[0] || '—') : '—';
}
export function itemNote(i: InventoryItem, t: Translate) {
  const entry = market[i.key] || {};
  const data = [];
  if (entry.damage)
    data.push(
      entry.damage + ' ' + t('damage', 'danni'),
      entry.shots ? entry.shots + ' ' + t('shots', 'colpi') : '',
      'ROF ' + entry.rate,
    );
  if (entry.sp) data.push('SP ' + entry.sp, 'EV ' + entry.ev);
  if (entry.capacity) data.push(entry.capacity + ' MU');
  if (entry.mu) data.push(entry.mu + ' MU');
  if (entry.humanity || i.hl) data.push('HL ' + i.hl);
  if (implants[i.key]) data.push(t(...implants[i.key]));
  return data.filter(Boolean).join(' · ');
}

export function rulesSummary(c: Character, lang: Lang): [string, string][] {
  const l = langIndex(lang),
    tr: Translate = (a, b) => (l ? b : a),
    d = derived(c),
    f = finances(c);
  const items = inventory(c),
    totals = skillTotals(c),
    money = (n: number) => amt(n, lang) + ' eb';
  const base = statIds
    .map((id) => {
      const n = c.stats?.[id],
        current =
          id === 'EMP' ? d.emp : id === 'REF' ? d.ref : id === 'BODY' ? d.body : knownStat(c, id);
      return id + ' ' + (n ?? '—') + (n != null && current !== n ? ' → ' + current : '');
    })
    .join(' · ');
  const rowSkills = Object.entries(totals)
    .filter(([, n]) => value(n))
    .map(([id, n]) => skillLabel(id, c, lang) + ' +' + n)
    .join(' · ');
  const armor = Object.keys(locations)
    .map((k) => locations[k][l] + ' ' + d.armor.sp[k])
    .join(' · ');
  const positions = new Map(items.map((i, index) => [i.uid, index]));
  const gear = items.map((i, index) => {
    const note = itemNote(i, tr),
      deck = i.deck ? positions.get(i.deck) : undefined;
    return (
      '#' +
      (index + 1) +
      ' ' +
      itemTitle(i, l) +
      ' (' +
      money(i.price) +
      ')' +
      (note ? ' · ' + note : '') +
      (market[i.key]?.areas
        ? ' · ' + (i.worn ? tr('worn', 'indossata') : tr('carried', 'trasportata'))
        : '') +
      (deck !== undefined ? ' → #' + (deck + 1) : '') +
      (i.note ? ' · ' + i.note : '')
    );
  });
  const result: [string, string][] = [
    [tr('Attributes (base → current)', 'Caratteristiche (base → attuale)'), base],
    [
      tr('Movement', 'Movimento'),
      tr('Run', 'Corsa') +
        ' ' +
        d.run +
        ' m · ' +
        tr('Leap', 'Salto') +
        ' ' +
        d.leap +
        ' m' +
        (d.vertical ? ' · ' + tr('Vertical', 'Verticale') + ' ' + d.vertical + ' m' : ''),
    ],
    [
      tr('Body', 'Costituzione'),
      tr('Carry', 'Trasporto') +
        ' ' +
        d.carry +
        ' kg · ' +
        tr('Lift', 'Sollevamento') +
        ' ' +
        d.lift +
        ' kg · SAVE ' +
        d.save +
        ' · BTM ' +
        d.btm,
    ],
    [
      tr('Humanity', 'Umanità'),
      amt(d.humanity, lang) + ' · HL ' + amt(d.hc, lang) + ' · EMP ' + d.emp,
    ],
    [tr('Skills (rank)', 'Abilità (livello)'), rowSkills || '—'],
    [
      tr('Funds', 'Fondi'),
      money(f.balance) +
        ' · ' +
        tr('Salary', 'Paga') +
        ' ' +
        money(f.perMonth) +
        '/' +
        tr('month', 'mese') +
        ' · ' +
        tr('Spent', 'Speso') +
        ' ' +
        money(f.spent),
    ],
    [
      tr('Employment', 'Occupazione'),
      !c.jobRoll
        ? '—'
        : c.jobRoll > 4
          ? tr('Unemployed', 'Disoccupato')
          : tr('Employed', 'Occupato'),
    ],
    [tr('Armor', 'Armatura'), armor + ' · EV ' + d.armor.ev],
    [
      tr('Initiative', 'Iniziativa'),
      '1D10 + ' +
        d.initiative +
        (items.some((i) => i.key === 'sandevistan')
          ? ' (+3 ' + tr('while active', 'se attivo') + ')'
          : ''),
    ],
    [tr('Equipment', 'Equipaggiamento'), gear.join('\n') || '—'],
  ];
  if (f.allowance)
    result.push([
      tr('Cyberware employer', 'Datore di lavoro per gli impianti'),
      sponsors[c.sponsor][l] +
        ' · ' +
        money(f.covered) +
        ' / ' +
        money(f.allowance) +
        (c.sponsorTerms ? ' · ' + c.sponsorTerms : ''),
    ]);
  return result;
}

export function balancedStats(pool: number | null) {
  if (!hasRank(pool, 18, 90)) return null;
  const base = Math.floor(pool / statIds.length);
  const extra = pool % statIds.length;
  return Object.fromEntries(statIds.map((id, i) => [id, base + (i < extra ? 1 : 0)]));
}

export function assignFastDice(dice: number[]) {
  if (dice.length !== 9 || !dice.every((n) => hasRank(n, 3, 10))) return null;
  return { statDice: dice, stats: Object.fromEntries(statIds.map((id, i) => [id, dice[i]])) };
}

export function suggestedCareer(c: Character) {
  const ids = careerIds(c);
  if (ids.length !== 10) return null;
  return Object.fromEntries(ids.map((id, i) => [id, i === 0 ? 6 : i === 9 ? 2 : 4]));
}

export function installedPrice(entry: CatalogItem) {
  return entry.price + (surgeryFees[entry.surgery ?? ''] || 0);
}

export function catalogPurchase(entry: CatalogItem, humanity: number, uid: string): InventoryItem {
  return {
    uid,
    key: entry.key,
    label: entry.label,
    category: entry.category,
    price: installedPrice(entry),
    hl: humanity,
    ...(entry.areas ? { worn: true } : {}),
    ...(entry.mu ? { deck: '' } : {}),
  };
}

export function removePurchase(items: readonly InventoryItem[], uid: string) {
  return items.filter((i) => i.uid !== uid).map((i) => (i.deck === uid ? { ...i, deck: '' } : i));
}
