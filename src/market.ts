import type { Category, CatalogItem } from './model/rule-types.ts';
import type { Label } from './model/types.ts';
// Named items and game values from the core rules. Prices in eurobucks (eb).
export const categories: Record<Category, Label> = {
  gear: ['Equipment', 'Attrezzatura'],
  armor: ['Armor', 'Armature'],
  weapon: ['Weapons', 'Armi'],
  cyber: ['Cyberware', 'Cyberware'],
  net: ['Cyberdecks & software', 'Cyberdeck e software'],
  living: ['Food, lodging & transport', 'Vitto, alloggio e trasporti'],
};
export const locations: Record<string, Label> = {
  head: ['Head', 'Testa'],
  torso: ['Torso', 'Torso'],
  armR: ['Right arm', 'Braccio destro'],
  armL: ['Left arm', 'Braccio sinistro'],
  legR: ['Right leg', 'Gamba destra'],
  legL: ['Left leg', 'Gamba sinistra'],
};
const rows: CatalogItem[] = [];
function item(
  category: Category,
  key: string,
  en: string,
  it: string,
  price: number,
  extra: Partial<CatalogItem> = {},
) {
  rows.push({ category, key, label: [en, it || en], price, ...extra });
}
const everyday: [string, string, string, number][] = [
  ['kit', 'Tech toolkit', 'Attrezzi da tecnico', 100],
  ['electro-kit', 'Electronics toolkit', 'Attrezzi per elettronica', 100],
  ['techscanner', 'Techscanner', 'Scanner tecnico', 600],
  ['goggles', 'Protective goggles', 'Occhiali protettivi', 20],
  ['mask', 'Breathing mask', 'Maschera respiratoria', 30],
  ['recorder', 'Digital recorder', 'Registratore digitale', 300],
  ['camera', 'Digital camera', 'Fotocamera digitale', 150],
  ['video', 'Video camera', 'Videocamera', 800],
  ['phone', 'Cellular phone', 'Cellulare', 400],
  ['radio', 'Pocket communicator', 'Comunicatore tascabile', 50],
  ['binoculars', 'Binoculars', 'Binocolo', 20],
  ['computer', 'Pocket computer', 'Computer tascabile', 100],
  ['laptop', 'Laptop computer', 'Computer portatile', 900],
  ['bag', 'Nylon carry bag', 'Borsa di nylon', 5],
  ['sleeping', 'Sleeping bag', 'Sacco a pelo', 25],
  ['medkit', 'Medkit', 'Borsa medica', 50],
  ['surgery-kit', 'Surgical kit', 'Attrezzi chirurgici', 400],
  ['firstaid-kit', 'First aid kit', 'Kit di primo soccorso', 10],
  ['scanner', 'Medscanner', 'Scanner medico', 300],
  ['chip', 'Data chip', 'Chip dati', 10],
  ['pants', 'Trousers, generic style', 'Pantaloni, stile generico', 20],
  ['top', 'Top, generic style', 'Maglia, stile generico', 15],
  ['jacket', 'Jacket, generic style', 'Giacca, stile generico', 35],
  ['shoes', 'Footwear, generic style', 'Scarpe, stile generico', 25],
  ['strings', 'Electric guitar, entry level', 'Chitarra elettrica, modello base', 100],
  ['keyboard-music', 'Synth keyboard, entry level', 'Tastiera musicale, modello base', 200],
];
everyday.forEach((row) => item('gear', ...row));

const living: [string, string, string, number][] = [
  ['kibble', 'Kibble, 1 week', 'Kibble, 1 settimana', 50],
  ['prepak', 'Generic prepak, 1 week', 'Prepak base, 1 settimana', 150],
  ['fresh', 'Fresh groceries, 1 week', 'Alimenti freschi, 1 settimana', 300],
  ['coffin', 'Coffin, 1 night in combat zone', 'Capsula, 1 notte in zona di combattimento', 20],
  ['hotel', 'Hotel room, 1 night in combat zone', 'Hotel, 1 notte in zona di combattimento', 100],
  [
    'rent',
    'Flat, 1 room/month in combat zone',
    'Appartamento, 1 stanza/mese in zona di combattimento',
    200,
  ],
  ['scooter', 'Scooter', 'Scooter', 500],
  ['motorcycle', 'Motorcycle', 'Motocicletta', 1500],
  ['citycar', 'CityCar', 'CityCar', 2000],
  ['trauma', 'Trauma Team, 1 month', 'Trauma Team, 1 mese', 500],
];
living.forEach((row) => item('living', ...row));

const limbs = { arms: ['armR', 'armL'], legs: ['legR', 'legL'] };
const jackets = ['torso', ...limbs.arms];
const armor: [string, string, string, number, number, number, string[], boolean][] = [
  ['leather', 'Heavy leather jacket', 'Giacca di cuoio pesante', 50, 4, 0, jackets, false],
  ['kevlar', 'Kevlar vest', 'Corpetto in Kevlar', 90, 10, 0, ['torso'], false],
  ['helmet', 'Steel helmet', 'Elmetto in acciaio', 20, 14, 0, ['head'], true],
  ['light-jacket', 'Light armor jacket', 'Giacca corazzata leggera', 150, 14, 0, jackets, false],
  ['med-jacket', 'Medium armor jacket', 'Giacca corazzata media', 200, 18, 1, jackets, false],
  ['flak', 'Flak vest', 'Gilet antischegge', 200, 20, 1, ['torso'], true],
  ['flak-pants', 'Flak pants', 'Pantaloni antischegge', 200, 20, 1, limbs.legs, true],
  [
    'nylon-helmet',
    'Ballistic nylon helmet',
    'Casco in nylon balistico',
    100,
    20,
    0,
    ['head'],
    true,
  ],
  ['heavy-jacket', 'Heavy armor jacket', 'Giacca corazzata pesante', 250, 20, 2, jackets, false],
  ['gunner', 'Door gunner’s vest', 'Corpetto da mitragliere', 250, 25, 3, ['torso'], true],
  ['metal', 'MetalGear', 'MetalGear', 600, 25, 2, Object.keys(locations), true],
];
armor.forEach(([key, en, it, price, sp, ev, areas, hard]) =>
  item('armor', key, en, it, price, { sp, ev, areas, hard }),
);

// Core tables pp. 61–62. Store only game statistics used on the dossier.
const weapons: [string, string, number, string, number | null, number][] = [
  ['c13', 'BudgetArms C-13', 75, '1D6', 8, 2],
  ['cybermag', 'Dai Lung Cybermag 15', 50, '1D6+1', 10, 2],
  ['x22', 'Federated Arms X-22', 150, '1D6+1', 10, 2],
  ['avenger', 'Militech Arms Avenger', 250, '2D6+1', 10, 2],
  ['streetmaster', 'Dai Lung Streetmaster', 250, '2D6+3', 12, 2],
  ['x9', 'Federated Arms X-9mm', 300, '2D6+1', 12, 2],
  ['auto3', 'BudgetArms Auto 3', 350, '3D6', 8, 2],
  ['type35', 'Sternmeyer Type 35', 400, '3D6', 8, 2],
  ['armalite', 'Armalite 44', 450, '4D6+1', 8, 1],
  ['amt', 'Colt AMT Model 2000', 500, '4D6+1', 8, 1],
  ['minami', 'Arasaka Minami 10', 500, '2D6+3', 40, 20],
  ['ronin', 'Militech Ronin', 450, '5D6', 35, 30],
  ['mono', 'Kendachi Monoknife', 200, '2D6', null, 1],
  ['katana', 'Kendachi MonoKatana', 600, '4D6', null, 1],
];
weapons.forEach(([key, en, price, damage, shots, rate]) =>
  item('weapon', key, en, en, price, { damage, shots, rate }),
);

// For installed cyberware the price field is the hardware price; fees are added at purchase (pp.75,80).
const ware: [string, string, string, number, string, string, string?][] = [
  ['biomonitor', 'Biomonitor', 'Biomonitor', 100, '1', 'N'],
  ['watch', 'Skinwatch', 'Orologio sottocutaneo', 50, '1', 'N'],
  ['chemskin', 'ChemSkin', 'ChemSkin', 200, '1D6/2', 'N'],
  ['synthskin', 'Synthskin', 'Pelle sintetica', 400, '1D6', 'N'],
  ['processor', 'Basic neural processor', 'Processore neurale base', 1000, '1D6', 'M'],
  ['kerenzikov1', 'Kerenzikov +1', 'Kerenzikov +1', 500, '1D6', 'N', 'processor'],
  ['kerenzikov2', 'Kerenzikov +2', 'Kerenzikov +2', 1000, '2D6', 'N', 'processor'],
  ['sandevistan', 'Sandevistan', 'Sandevistan', 1600, '1D6/2', 'N', 'processor'],
  ['touch', 'Tactile boost', 'Potenziamento tattile', 100, '2', 'N', 'processor'],
  ['smell', 'Olfactory boost', 'Potenziamento olfattivo', 100, '2', 'N', 'processor'],
  ['pain', 'Pain editor', 'Inibitore del dolore', 200, '2D6', 'N', 'processor'],
  ['modem-link', 'Cybermodem link', 'Collegamento al cybermodem', 100, '1', 'N', 'processor'],
  ['vehicle-link', 'Vehicle link', 'Interfaccia veicoli', 100, '3', 'N', 'processor'],
  ['gun-link', 'Smartgun link', 'Interfaccia smartgun', 100, '2', 'N', 'processor'],
  [
    'plugs',
    'Interface plugs, pair',
    'Coppia di prese di interfaccia',
    200,
    '1D6',
    'M',
    'processor',
  ],
  ['chipware', 'Chipware socket', 'Presa per chip', 200, '1D6/2', 'N', 'processor'],
  ['filters', 'Nasal filters', 'Filtri nasali', 60, '2', 'M'],
  ['gills', 'Gills', 'Branchie artificiali', 400, '3D6', 'MA'],
  ['air', 'Independent air supply', 'Riserva d’aria', 300, '2D6', 'MA'],
  ['pocket', 'Subdermal pocket', 'Tasca sottocutanea', 200, '2D6', 'M'],
  ['motion', 'Motion detector', 'Sensore di movimento', 200, '2D6', 'M'],
  ['voice', 'Voice synthesizer', 'Sintetizzatore vocale', 600, '1D6', 'M'],
  ['lace', 'Muscle & bone lace', 'Rinforzo muscolare e osseo', 1500, '1D6/2', 'N'],
  ['eye', 'Basic cyberoptic', 'Occhio cibernetico base', 500, '2D6', 'MA'],
  ['color', 'Color shift', 'Occhio a colore variabile', 300, '0.5', 'N', 'eye'],
  ['optics', 'Image enhancement', 'Potenziamento dell’immagine', 300, '1', 'N', 'eye'],
  ['low-lite', 'Low Lite', 'Visione crepuscolare', 200, '0.5', 'N', 'eye'],
  ['tele', 'Teleoptics', 'Teleottica', 150, '0.5', 'N', 'eye'],
  ['audio', 'Cyberaudio system', 'Sistema cyberaudio', 500, '2D6', 'M'],
  ['hearing', 'Amplified hearing', 'Udito amplificato', 200, '1', 'N', 'audio'],
  ['radio-link', 'Radio link', 'Collegamento radio', 100, '1', 'N', 'audio'],
  ['audio-edit', 'Sound editing', 'Filtro audio selettivo', 150, '0.5', 'N', 'audio'],
  ['cyberarm', 'Cyberarm', 'Cyberbraccio', 3000, '2D6', 'CR'],
  ['cyberleg', 'Cyberleg', 'Cybergamba', 2000, '2D6', 'CR'],
  ['shoulders', 'Artificial shoulder mount', 'Supporto per spalle artificiali', 1500, '2D6', 'CR'],
  ['hand', 'Standard hand', 'Mano standard', 150, '0', 'N', 'cyberarm'],
  ['hand-tool', 'Tool hand', 'Mano multiutensile', 200, '2', 'N', 'cyberarm'],
  ['foot', 'Standard foot', 'Piede standard', 200, '0', 'N', 'cyberleg'],
  ['foot-tool', 'Tool foot', 'Piede multiutensile', 300, '2', 'N', 'cyberleg'],
  ['forearm-blades', 'Wolvers', 'Wolvers', 600, '3D6+1', 'M'],
  ['skinweave', 'Skinweave', 'Pelle rinforzata', 2000, '2D6', 'N'],
  ['subdermal', 'Subdermal armor', 'Armatura sottocutanea', 1200, '2D6', 'CR'],
];
ware.forEach(([key, en, it, price, humanity, surgery, requires]) =>
  item('cyber', key, en, it, price, { humanity, surgery, requires }),
);
export const surgeryFees: Record<string, number> = { N: 0, M: 500, MA: 1500, CR: 2500 };
export const implants: Record<string, Label> = {
  biomonitor: ['+2 to resist torture or drugs', '+2 per resistere a torture o droghe'],
  sandevistan: [
    '+3 initiative while active for 5 turns',
    '+3 all’iniziativa per 5 turni durante l’attivazione',
  ],
  kerenzikov1: ['+1 initiative, always active', '+1 all’iniziativa, sempre attivo'],
  kerenzikov2: ['+2 initiative, always active', '+2 all’iniziativa, sempre attivo'],
  touch: ['+2 awareness by touch', '+2 a osservare tramite il tatto'],
  smell: [
    '+2 awareness by smell or tracking by scent',
    '+2 a osservare o seguire tracce tramite l’olfatto',
  ],
  optics: ['+2 visual searches', '+2 alle ricerche visive'],
  hearing: ['+1 hearing-based awareness', '+1 a osservare tramite l’udito'],
  'audio-edit': [
    '+2 awareness when isolating a conversation',
    '+2 a osservare isolando una conversazione',
  ],
  lace: ['+2 BODY', '+2 BODY'],
  cyberarm: ['4 option spaces', '4 spazi per opzioni'],
  cyberleg: ['3 option spaces', '3 spazi per opzioni'],
  skinweave: ['SP 12 over the body', 'SP 12 su tutto il corpo'],
  subdermal: ['SP 18 on torso', 'SP 18 al torso'],
};

const decks: [string, string, string, number, number][] = [
  ['deck-used', 'Used standard cyberdeck', 'Cyberdeck standard usato', 500, 10],
  ['deck', 'New standard cyberdeck', 'Cyberdeck standard nuovo', 1000, 10],
  ['deck-port', 'Portable cyberdeck', 'Cyberdeck portatile', 2000, 10],
  ['parraline', 'Zetatech Parraline 5750', '', 3600, 10],
  ['elysia', 'SGI Elysia', '', 4260, 20],
];
decks.forEach(([key, en, it, price, capacity]) => item('net', key, en, it, price, { capacity }));
item('net', 'trodes', 'Deck electrode set', 'Elettrodi da cyberdeck', 10);
item('net', 'keys', 'Deck keyboard', 'Tastiera per cyberdeck', 100);
item('net', 'reader', 'Chip reader', 'Lettore di chip', 100);
item('net', 'leads', 'Interface cables, basic', 'Cavi di interfaccia base', 20);
const software: [string, number, number][] = [
  ['Hammer', 400, 1],
  ['Jackhammer', 360, 2],
  ['Worm', 660, 5],
  ['Code Cracker', 380, 2],
  ['Watchdog', 610, 5],
  ['SeeYa', 280, 1],
  ['Invisibility', 300, 1],
  ['Stealth', 480, 3],
  ['Shield', 150, 1],
  ['Force Shield', 160, 2],
  ['Killer II', 1320, 5],
  ['Manticore', 880, 3],
  ['Open Sesame', 130, 1],
  ['Genie', 150, 1],
  ['Databaser', 180, 2],
  ['NetMap', 130, 1],
  ['Backup', 140, 1],
  ['Imp I', 1000, 3],
];
software.forEach(([name, price, mu]) =>
  item('net', 'soft-' + name.toLowerCase().replaceAll(' ', '-'), name, name, price, { mu }),
);
export const market: Record<string, CatalogItem> = Object.fromEntries(
  rows.map((row) => [row.key, row]),
);
