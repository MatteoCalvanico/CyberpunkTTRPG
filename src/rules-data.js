// CP2020 2.01, pp. 25–29 and 43–46. Stable identifiers are part of the CSV format.
export const stats = {
  INT: ['Intelligence', 'Intelligenza'], REF: ['Reflexes', 'Riflessi'],
  TECH: ['Technical ability', 'Tecnica'], COOL: ['Cool', 'Freddezza'],
  ATTR: ['Attractiveness', 'Fascino'], LUCK: ['Luck', 'Fortuna'],
  MA: ['Movement', 'Movimento'], BODY: ['Body', 'Costituzione'], EMP: ['Empathy', 'Empatia']
};

const skillGroups = {
  ATTR: [
    ['groom','Personal grooming','Cura della persona'], ['style','Wardrobe & style','Guardaroba e stile']
  ],
  BODY: [
    ['endurance','Endurance','Resistenza'], ['strength','Strength feat','Prove di forza'], ['swim','Swimming','Nuoto']
  ],
  COOL: [
    ['interrogate','Interrogation','Interrogare'], ['intimidate','Intimidate','Intimidire'],
    ['oratory','Oratory','Oratoria'], ['resist','Resist torture/drugs','Resistere a torture e droghe'],
    ['street','Streetwise','Conoscenza della strada']
  ],
  EMP: [
    ['perception','Human perception','Percepire intenzioni'], ['interview','Interview','Intervistare'],
    ['leadership','Leadership','Comando'], ['seduce','Seduction','Sedurre'], ['social','Social','Etichetta'],
    ['persuade','Persuasion & fast talk','Persuadere e raggirare'], ['perform','Perform','Esibirsi']
  ],
  INT: [
    ['account','Accounting','Contabilità'], ['anthropology','Anthropology','Antropologia'],
    ['notice','Awareness/notice','Osservare'], ['biology','Biology','Biologia'], ['botany','Botany','Botanica'],
    ['chemistry','Chemistry','Chimica'], ['compose','Composition','Composizione'], ['diagnose','Diagnose illness','Diagnosticare malattie'],
    ['education','Education & general knowledge','Istruzione e cultura generale'], ['expert','Expert','Specializzazione'],
    ['gamble','Gambling','Gioco d’azzardo'], ['geology','Geology','Geologia'], ['hide','Hide/evade','Nascondersi e seminare'],
    ['history','History','Storia'], ['language','Language','Lingua'], ['research','Library search','Ricerca in archivio'],
    ['math','Mathematics','Matematica'], ['physics','Physics','Fisica'], ['program','Programming','Programmare'],
    ['track','Shadow/track','Pedinare e seguire tracce'], ['market','Stock market','Borsa'],
    ['systems','System knowledge','Conoscenza dei sistemi'], ['teach','Teaching','Insegnare'],
    ['survive','Wilderness survival','Sopravvivenza'], ['zoology','Zoology','Zoologia']
  ],
  REF: [
    ['archery','Archery','Tiro con l’arco'], ['athletics','Athletics','Atletica'], ['brawl','Brawling','Rissa'],
    ['dance','Dance','Danza'], ['dodge','Dodge & escape','Schivare e liberarsi'], ['drive','Driving','Guidare'],
    ['sword','Fencing','Scherma'], ['handgun','Handgun','Pistole'], ['heavy','Heavy weapons','Armi pesanti'],
    ['martial','Martial art','Arte marziale'], ['melee','Melee','Armi da mischia'], ['bike','Motorcycle','Motociclette'],
    ['machinery','Operate heavy machinery','Manovrare macchinari pesanti'], ['gyro','Pilot gyro','Pilotare autogiri'],
    ['plane','Pilot fixed wing','Pilotare aerei'], ['airship','Pilot dirigible','Pilotare dirigibili'],
    ['av','Pilot vectored thrust','Pilotare a spinta vettoriale'], ['rifle','Rifle','Fucili'],
    ['stealth','Stealth','Furtività'], ['smg','Submachinegun','Mitra']
  ],
  TECH: [
    ['aerotech','Aero tech','Tecnica aeronautica'], ['avtech','AV tech','Tecnica AV'], ['basic','Basic tech','Tecnica di base'],
    ['cryo','Cryotank operation','Gestire crioserbatoi'], ['deckdesign','Cyberdeck design','Progettare cyberdeck'],
    ['cybertech','Cybertech','Cybertecnica'], ['demolitions','Demolitions','Demolizioni'], ['disguise','Disguise','Travestimento'],
    ['electronics','Electronics','Elettronica'], ['security','Electronic security','Sicurezza elettronica'],
    ['firstaid','First aid','Primo soccorso'], ['forge','Forgery','Falsificare'], ['gyrotech','Gyro tech','Tecnica autogiri'],
    ['paint','Paint or draw','Dipingere o disegnare'], ['photo','Photo & film','Fotografia e riprese'],
    ['pharma','Pharmaceuticals','Farmacologia'], ['lock','Pick lock','Scassinare'], ['pocket','Pick pocket','Borseggiare'],
    ['instrument','Play instrument','Suonare uno strumento'], ['weaponsmith','Weaponsmith','Tecnica delle armi']
  ]
};

export const skills = Object.fromEntries(Object.entries(skillGroups).flatMap(([stat, rows]) =>
  rows.map(([id, en, it]) => [id, {stat, label:[en,it]}])));

const roleRows = [
  ['rockerboy','Rockerboy','Rocker','Charismatic Leadership','Leadership carismatica',
    'Give a crowd a reason to take a risk. Your stage might be an underpass tonight.', 'Dai a una folla un motivo per esporsi. Stasera il tuo palco potrebbe essere un sottopasso.',
    'notice perform style compose brawl instrument street persuade seduce', [1000,1500,2000,5000,8000,12000]],
  ['solo','Solo','Solitario','Combat Sense','Senso del combattimento',
    'Read danger before the rest of the crew sees it. Decide whose back you cover.', 'Intuisci il pericolo prima degli altri. Scegli a chi coprire le spalle.',
    'notice handgun brawl melee weaponsmith rifle athletics smg stealth',[2000,3000,4500,7000,9000,12000]],
  ['netrunner','Netrunner','Netrunner','Interface','Interfaccia',
    'Your crew meets you at a street corner. Your real workspace is on the other side of a socket.', 'La squadra ti aspetta all’angolo. Il tuo posto di lavoro è dall’altra parte di una presa.',
    'notice basic education systems cybertech deckdesign compose electronics program',[1000,2000,3000,5000,7000,10000]],
  ['techie','Techie','Tecnico','Jury Rig','Riparazione improvvisata',
    'When the only spare part in sight is broken too, everybody looks at you.', 'Quando anche l’unico pezzo di ricambio è rotto, tutti guardano te.',
    'notice basic cybertech teach education electronics',[1000,2000,3000,4000,6000,8000]],
  ['medtechie','Medtechie','Medico','Medical Tech','Tecnica medica',
    'Patch the crew together and decide which call gets the last bed in your clinic.', 'Rimetti in piedi la squadra e decidi a chi dare l’ultimo letto in clinica.',
    'notice basic diagnose education cryo research pharma zoology perception',[1600,3000,5000,7000,10000,15000]],
  ['media','Media','Reporter','Credibility','Credibilità',
    'Find the witness, check the lead and decide whether your source can survive tonight’s broadcast.', 'Trova il testimone, verifica la pista e valuta se la fonte sopravviverà al servizio di stasera.',
    'notice compose education persuade perception social street photo interview',[1000,1200,3000,5000,7000,10000]],
  ['cop','Cop','Poliziotto','Authority','Autorità',
    'Your badge opens doors. On patrol you learn which ones to knock on first.', 'Il distintivo apre porte. Di pattuglia impari a quali conviene bussare prima.',
    'notice handgun perception athletics education brawl melee interrogate street',[1000,1200,3000,5000,7000,9000]],
  ['corporate','Corporate','Corporativo','Resources','Risorse',
    'Call in staff, favors and company resources. Every approval leaves your name on a document.', 'Mobilita persone e risorse aziendali. Ogni autorizzazione porta la tua firma.',
    'notice perception education research social persuade market style groom',[1500,3000,5000,7000,9000,12000]],
  ['fixer','Fixer','Fixer','Streetdeal','Affari di strada',
    'Know who has the goods, who owes a favor and which introductions need a neutral address.', 'Sai chi ha la merce, chi deve un favore e quali incontri richiedono un indirizzo neutrale.',
    'notice forge handgun brawl melee lock pocket intimidate persuade',[1500,3000,5000,7000,8000,10000]],
  ['nomad','Nomad','Nomade','Family','Famiglia',
    'You travel with people who share engines, food and trouble. Decide what you owe the pack.', 'Viaggi con chi condivide motori, cibo e guai. Decidi cosa devi al branco.',
    'notice endurance melee rifle drive basic survive brawl athletics',[1000,1500,2000,3000,4000,5000]]
];

export const roles = roleRows.map(([id,en,it,se,si,de,di,career,pay]) =>
  ({id,name:[en,it],special:[se,si],desc:[de,di],career:career.split(' '),pay}));
