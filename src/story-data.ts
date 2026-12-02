import type { Label, Lang } from './model/types.ts';
import type { StoryTable } from './model/story-types.ts';

// CP2020 2.01, printed pp. 34–39. Store outcome numbers, so changing language
// never changes a roll. Weights below specify the number of die faces per outcome.
function table(
  enTitle: string,
  itTitle: string,
  en: string,
  it: string,
  weights?: readonly number[] | null,
  faces?: number[],
): StoryTable {
  const english = en.split('|');
  const italian = it.split('|');
  if (english.length !== italian.length) throw Error(enTitle);
  const rows: Label[] = english.map((label, index) => [label, italian[index]]);
  return {
    title: [enTitle, itTitle],
    rows,
    faces: faces || rows.flatMap((_, i) => Array.from({ length: weights?.[i] ?? 1 }, () => i + 1)),
  };
}

export const tables = {
  clothing: table(
    'Clothing',
    'Abbigliamento',
    'Motorcycle leathers|Denim|Tailored businesswear|Coveralls|Miniskirts|Designer wear|Camouflage|Everyday streetwear|Bare skin|Thrift-store layers',
    'Pelle da motociclista|Denim|Completo da ufficio|Tuta intera|Minigonne|Alta moda|Mimetica|Abiti quotidiani|Pelle nuda|Strati da mercatino',
  ),
  hair: table(
    'Hair',
    'Capelli',
    'Mohawk|Long and tangled|Short spikes|Unruly volume|Shaved head|Striped|Tinted|Short and tidy|Short curls|Long and straight',
    'Cresta|Lunghi e arruffati|Corti a punta|Voluminosi e ribelli|Testa rasata|A strisce|Tinti|Corti e ordinati|Ricci corti|Lunghi e lisci',
  ),
  detail: table(
    'Signature detail',
    'Dettaglio distintivo',
    'Ink on skin|Mirrored glasses|Ceremonial scars|Studded gloves|Nose jewelry|Earrings|Long nails|Stiletto boots|Unusual contact lenses|Cut-off gloves',
    'Tatuaggi|Occhiali a specchio|Cicatrici rituali|Guanti borchiati|Piercing al naso|Orecchini|Unghie lunghe|Stivali a spillo|Lenti a contatto insolite|Guanti senza dita',
  ),
  origin: table(
    'Cultural roots',
    'Radici culturali',
    'Anglo-American|African|Japanese or Korean|Central European or Soviet|Pacific Islander|Chinese or Southeast Asian|Black American|Hispanic American|Central or South American|European',
    'Angloamericane|Africane|Giapponesi o coreane|Mitteleuropee o sovietiche|Isole del Pacifico|Cinesi o del Sud-est asiatico|Afroamericane|Ispanoamericane|Centroamericane o sudamericane|Europee',
  ),
  family: table(
    'Family background',
    'Ambiente familiare',
    'Corporate leadership|Company management|Corporate technical staff|Nomad convoy|Pirate flotilla|Street gang|Crime boss’s household|Combat Zone poverty|Unhoused in the city|Arcology community',
    'Dirigenza corporativa|Quadri aziendali|Tecnici corporativi|Convoglio nomade|Flotta pirata|Gang di strada|Famiglia di un boss|Povertà nella Zona di Combattimento|Senza casa in città|Comunità di un’arcologia',
  ),
  parents: table(
    'Parents',
    'Genitori',
    'Both alive|One or both affected',
    'Entrambi in vita|Un evento ha colpito uno o entrambi',
    [6, 4],
  ),
  parentFate: table(
    'What happened to them?',
    'Che cosa è successo?',
    'Lost in a war|Accidental death|Killed deliberately|Memory loss|Never met them|In hiding for your safety|Raised by relatives for protection|Raised yourself on the street|Placed for adoption|Sold for money',
    'Persi in guerra|Morti per un incidente|Uccisi di proposito|Perdita di memoria|Mai conosciuti|Nascosti per proteggerti|Affidato a parenti per protezione|Cresciuto da solo in strada|Dato in adozione|Venduto per denaro',
  ),
  status: table(
    'Family security',
    'Sicurezza della famiglia',
    'At risk|Stable',
    'In pericolo|Stabile',
    [6, 4],
  ),
  tragedy: table(
    'Family crisis',
    'Crisi familiare',
    'Betrayal wiped out the family assets|Ruin through bad management|Driven out of the family home|Imprisoned, with one escapee|Everyone else disappeared|Only one survived an attack|Caught in a long conspiracy|Family scattered after a disaster|Inherited feud|Family debt fell to you',
    'Tradimento e patrimonio perduto|Rovina per cattiva gestione|Cacciati dalla propria casa|Imprigionati, con una sola fuga|Scomparsi tutti tranne te|Unico superstite a un attacco|Coinvolti in un lungo complotto|Dispersi dopo un disastro|Faida ereditata|Debito di famiglia ricaduto su di te',
  ),
  childhood: table(
    'Childhood surroundings',
    'Luoghi dell’infanzia',
    'Unsupervised city streets|Sheltered company suburb|Traveling Nomad convoy|Declining affluent district|Fortified corporate city block|Heart of the Combat Zone|Remote small town|Large arcology|Seafaring pirate community|Corporate farm or research site',
    'Strade di città senza adulti|Sobborgo aziendale protetto|Convoglio nomade itinerante|Quartiere ricco in declino|Isolato corporativo fortificato|Cuore della Zona di Combattimento|Paese isolato|Grande arcologia|Comunità pirata sul mare|Azienda agricola o centro di ricerca corporativo',
  ),
  siblingCount: table(
    'Brothers and sisters',
    'Fratelli e sorelle',
    '1|2|3|4|5|6|7|None',
    '1|2|3|4|5|6|7|Nessuno',
    [1, 1, 1, 1, 1, 1, 1, 3],
  ),
  sex: table('Gender', 'Genere', 'Woman|Man', 'Donna|Uomo', null, [1, 2, 1, 2, 1, 2, 1, 2, 1, 2]),
  order: table(
    'Relative age',
    'Età rispetto a te',
    'Older|Younger|Twin',
    'Maggiore|Minore|Gemello/a',
    [5, 4, 1],
  ),
  regard: table(
    'How they feel about you',
    'Come ti considera',
    'Dislike|Affection|Indifference|Adoration|Hatred',
    'Antipatia|Affetto|Indifferenza|Adorazione|Odio',
    [2, 2, 2, 2, 2],
  ),
  trait: table(
    'Temperament',
    'Temperamento',
    'Quiet and guarded|Rebellious and volatile|Proud and distant|Impulsive and moody|Anxious perfectionist|Grounded and serious|Playful and distracted|Secretive and cunning|Analytical and distant|Warm and sociable',
    'Silenzioso e diffidente|Ribelle e irascibile|Fiero e distante|Impulsivo e lunatico|Perfezionista ansioso|Equilibrato e serio|Giocoso e distratto|Riservato e astuto|Analitico e distaccato|Cordiale ed estroverso',
  ),
  person: table(
    'Who matters most?',
    'Chi conta di più?',
    'A parent|A sibling|A partner|A friend|Yourself|An animal companion|A mentor|A public figure|Your private hero|Nobody',
    'Un genitore|Un fratello o una sorella|Un partner|Un amico|Te stesso|Un animale|Un mentore|Un personaggio pubblico|Il tuo eroe personale|Nessuno',
  ),
  value: table(
    'Guiding value',
    'Valore guida',
    'Wealth|Honor|Keeping promises|Truthfulness|Learning|Settling a score|Love|Influence|Pleasure|Friendship',
    'Ricchezza|Onore|Mantenere le promesse|Sincerità|Conoscenza|Rivalsa|Amore|Potere|Divertimento|Amicizia',
  ),
  outlook: table(
    'View of strangers',
    'Come vedi gli altri',
    'Indifferent|Mostly likeable|Mostly irritating|Useful for your aims|Each life matters|Potential obstacles|Never trust them|Humanity should disappear|People are wonderful',
    'Con indifferenza|Quasi tutti simpatici|Quasi tutti insopportabili|Strumenti per i tuoi fini|Ogni vita conta|Possibili ostacoli|Meglio diffidare|L’umanità dovrebbe sparire|Le persone sono splendide',
    [2, 1, 1, 1, 1, 1, 1, 1, 1],
  ),
  possession: table(
    'Keepsake',
    'Oggetto del cuore',
    'A weapon|A tool|Some clothing|An old photo|A book or journal|A recording|An instrument|Jewelry|A toy|A letter',
    'Un’arma|Un attrezzo|Un capo di vestiario|Una vecchia foto|Un libro o un diario|Una registrazione|Uno strumento musicale|Un gioiello|Un giocattolo|Una lettera',
  ),
  kind: table(
    'Event',
    'Evento',
    'Fortune or disaster|A new ally or enemy|Romance|Quiet year',
    'Fortuna o disgrazia|Un nuovo alleato o rivale|Amore|Anno tranquillo',
    [3, 3, 2, 2],
  ),
  fortune: table(
    'Turn of fortune',
    'Sorte',
    'A setback|A lucky break',
    'Una disgrazia|Un colpo di fortuna',
    null,
    [1, 2, 1, 2, 1, 2, 1, 2, 1, 2],
  ),
  loss: table(
    'What went wrong?',
    'Che cosa è andato storto?',
    'Lost money or ran up a debt|Captivity|Lasting illness or dependency|Betrayal|A serious accident|Loss of someone close|Falsely accused|Wanted by police|Pursued by a corporation|Lasting impairment',
    'Perdita di denaro o debito|Prigionia|Malattia o dipendenza persistente|Tradimento|Incidente grave|Perdita di una persona cara|Falsa accusa|Ricercato dalla polizia|Braccato da una corporazione|Menomazione permanente',
  ),
  win: table(
    'What went right?',
    'Che cosa è andato bene?',
    'City hall connection|Unexpected money|Profitable job|Martial arts mentor|Academic mentor|A corporate executive owes a favor|A Nomad pack offers help|A contact in the police|A friendly local gang|Weapons instructor',
    'Contatto nell’amministrazione|Denaro inatteso|Incarico redditizio|Maestro di arti marziali|Insegnante|Favore da un dirigente|Appoggio di un branco nomade|Contatto in polizia|Gang locale amica|Istruttore d’armi',
  ),
  connection: table(
    'Which office?',
    'Quale ufficio?',
    'Police|District attorney|Mayor',
    'Polizia|Procura|Sindaco',
    [4, 3, 3],
  ),
  betrayal: table(
    'Betrayal',
    'Tradimento',
    'Blackmail|Secret exposed|Betrayed by a close friend',
    'Ricatto|Segreto svelato|Tradimento di un amico',
    [3, 4, 3],
  ),
  accident: table(
    'Lasting consequence',
    'Conseguenza',
    'Disfigurement|Hospitalized|Lost memories|Recurring nightmares',
    'Sfigurato|Ricovero|Ricordi perduti|Incubi ricorrenti',
    [4, 2, 2, 2],
  ),
  bereavement: table(
    'Cause of death',
    'Causa della morte',
    'Accident|Unknown killer|Known killer, evidence missing',
    'Incidente|Colpevole sconosciuto|Colpevole noto, prove mancanti',
    [5, 3, 2],
  ),
  accusation: table(
    'Allegation',
    'Accusa',
    'Theft|Cowardice|Homicide|Sexual violence|Dishonesty or betrayal',
    'Furto|Codardia|Omicidio|Violenza sessuale|Menzogna o tradimento',
    [3, 2, 3, 1, 1],
  ),
  pursuit: table(
    'Who is looking for you?',
    'Chi ti cerca?',
    'A few officers|Local police|State forces|Federal agency',
    'Singoli agenti|Polizia locale|Forze regionali|Agenzia federale',
    [3, 3, 2, 2],
  ),
  corp: table(
    'Corporate reach',
    'Portata della corporazione',
    'Local|Regional|National|Multinational',
    'Locale|Regionale|Nazionale|Multinazionale',
    [3, 3, 2, 2],
  ),
  injury: table(
    'Type of impairment',
    'Tipo di menomazione',
    'Neurological damage|Phobia or anxiety|Severe psychological trauma',
    'Danno neurologico|Fobia o ansia|Grave trauma psichico',
    [3, 4, 3],
  ),
  response: table(
    'Your response',
    'La tua risposta',
    'Clear your name|Move on|Seek retribution|Recover what was lost|Protect others involved',
    'Ripulire il tuo nome|Voltare pagina|Cercare rivalsa|Recuperare il maltolto|Proteggere le altre persone coinvolte',
    [2, 2, 2, 2, 2],
  ),
  relation: table('Relationship', 'Rapporto', 'Friend|Enemy', 'Amicizia|Ostilità', [5, 5]),
  friend: table(
    'Your connection',
    'Il vostro legame',
    'Protective elder figure|Younger protégé|Mentor|Colleague|Former partner|Former enemy|Surrogate parent|Relative|Childhood friend|Shared interest',
    'Figura protettiva più grande|Protetto più giovane|Mentore|Collega|Ex partner|Ex rivale|Figura genitoriale|Parente|Amicizia d’infanzia|Interesse comune',
  ),
  enemy: table(
    'Their place in your life',
    'Il suo posto nella tua vita',
    'Former friend|Former partner|Relative|Childhood bully|Your employee|Your employer|Colleague|Gang member|Corporate executive|Government officer',
    'Ex amico|Ex partner|Parente|Rivale d’infanzia|Un tuo dipendente|Il tuo datore di lavoro|Collega|Membro di una gang|Dirigente corporativo|Funzionario pubblico',
  ),
  cause: table(
    'Origin of the dispute',
    'Origine della disputa',
    'Loss of status|Loss of someone close|Public humiliation|Accusation of weakness|Permanent injury|Desertion|Rejected offer|Immediate dislike|Romantic rivalry|A plan was foiled',
    'Perdita di prestigio|Perdita di una persona cara|Umiliazione pubblica|Accusa di debolezza|Ferita permanente|Abbandono|Proposta respinta|Antipatia a prima vista|Rivalità amorosa|Piano sabotato',
  ),
  scar: table(
    'Injury',
    'Lesione',
    'Lost eye|Lost arm|Severe scarring',
    'Occhio perso|Braccio perso|Cicatrici gravi',
    [2, 2, 2],
  ),
  anger: table(
    'Whose grudge?',
    'Chi porta rancore?',
    'They resent you|You resent them|Mutual hatred',
    'L’altra persona|Tu|Entrambi',
    [4, 3, 3],
  ),
  encounter: table(
    'If you meet again',
    'Al prossimo incontro',
    'Attack|Keep away|Undermine indirectly|Ignore|Verbal confrontation',
    'Aggressione|Evitarsi|Colpire indirettamente|Ignorarsi|Scontro verbale',
    [2, 2, 2, 2, 2],
  ),
  reach: table(
    'Enemy’s backing',
    'Appoggi del nemico',
    'Alone|A few friends|Street gang|Small company|Large corporation|Government agency',
    'Nessuno|Pochi amici|Una gang|Piccola azienda|Grande corporazione|Agenzia governativa',
    [3, 2, 2, 1, 1, 1],
  ),
  romance: table(
    'How did it turn out?',
    'Com’è andata?',
    'Happy relationship|Tragic ending|Complicated relationship|Brief encounters',
    'Relazione felice|Epilogo tragico|Relazione complicata|Incontri occasionali',
    [4, 1, 2, 3],
  ),
  ending: table(
    'What ended it?',
    'Perché è finita?',
    'Fatal accident|Unexplained disappearance|Grew apart|Competing ambitions or revenge|Kidnapping|Psychological crisis|Death by suicide|Death in a fight|Lost to a rival|Imprisonment or exile',
    'Incidente mortale|Scomparsa misteriosa|Allontanamento|Obiettivi incompatibili o vendetta|Rapimento|Crisi psicologica|Morte per suicidio|Morte in uno scontro|Un rivale|Prigionia o esilio',
  ),
  obstacle: table(
    'What stands in the way?',
    'Qual è l’ostacolo?',
    'Their family dislikes you|Their family tries to remove you|Your loved ones disapprove|Another suitor|Forced apart|Constant arguments|Work rivalry|Jealousy|Infidelity|Conflicting family backgrounds',
    'La sua famiglia ti detesta|La sua famiglia cerca di allontanarti|I tuoi cari disapprovano|Un corteggiatore|Separazione forzata|Litigi continui|Rivalità professionale|Gelosia|Infedeltà|Origini familiari in conflitto',
  ),
  feelings: table(
    'Feelings today',
    'Sentimenti di oggi',
    'They still love you|You still love them|Mutual love|You hate them|They hate you|Mutual hatred|Friendship|Both moved on|You care, they resent you|They care, you resent them',
    'Ti ama ancora|Ami ancora questa persona|Amore reciproco|La odi|Ti odia|Odio reciproco|Amicizia|Entrambi oltre la storia|Tu provi affetto, l’altra persona rancore|L’altra persona prova affetto, tu rancore',
  ),
  amount: table(
    'Die result (× 100 eb)',
    'Risultato del dado (× 100 eb)',
    '1|2|3|4|5|6|7|8|9|10',
    '1|2|3|4|5|6|7|8|9|10',
  ),
  months: table('Months', 'Mesi', '1|2|3|4|5|6|7|8|9|10', '1|2|3|4|5|6|7|8|9|10'),
};

export const langGroups = [
  'English',
  'Bantu,Fante,Kongo,Ashanti,Zulu,Swahili',
  'Japanese,Korean',
  'Bulgarian,Russian,Czech,Polish,Ukrainian,Slovak',
  'Micronesian,Tagalog,Polynesian,Malayan,Sudanese,Indonesian,Hawaiian',
  'Burmese,Cantonese,Mandarin,Thai,Tibetan,Vietnamese',
  'English,Blackfolk',
  'Spanish,English',
  'Spanish,Portuguese',
  'French,German,English,Spanish,Italian,Greek,Danish,Dutch,Norwegian,Swedish,Finnish',
].map((group) => group.split(','));

// A v1 dossier may retain an older Pacific-language label. New choices use p. 34 as printed.
export function languages(origin?: number, existing = '') {
  const options = langGroups[(origin ?? 0) - 1] || [];
  return origin === 5 && ['Malay', 'Sundanese'].includes(existing)
    ? [...options, existing]
    : options;
}

const itLanguages: Record<string, string> = {
  English: 'Inglese',
  Japanese: 'Giapponese',
  Korean: 'Coreano',
  Bulgarian: 'Bulgaro',
  Russian: 'Russo',
  Czech: 'Ceco',
  Polish: 'Polacco',
  Ukrainian: 'Ucraino',
  Slovak: 'Slovacco',
  Micronesian: 'Micronesiano',
  Polynesian: 'Polinesiano',
  Malayan: 'Malese',
  Sudanese: 'Sudanese',
  Malay: 'Malese',
  Sundanese: 'Sundanese',
  Indonesian: 'Indonesiano',
  Hawaiian: 'Hawaiano',
  Burmese: 'Birmano',
  Cantonese: 'Cantonese',
  Mandarin: 'Mandarino',
  Thai: 'Thailandese',
  Tibetan: 'Tibetano',
  Vietnamese: 'Vietnamita',
  Spanish: 'Spagnolo',
  Portuguese: 'Portoghese',
  French: 'Francese',
  German: 'Tedesco',
  Italian: 'Italiano',
  Greek: 'Greco',
  Danish: 'Danese',
  Dutch: 'Olandese',
  Norwegian: 'Norvegese',
  Swedish: 'Svedese',
  Finnish: 'Finlandese',
};
export const languageName = (name: string, lang: Lang) =>
  lang === 'it' ? itLanguages[name] || name : name;
