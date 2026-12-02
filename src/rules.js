import {stats, skills, roles} from './rules-data.js';
import {languageName} from './story-data.js';
import {categories, locations, market, surgeryFees, implants} from './market.js';
export {roles};

const statIds = Object.keys(stats);
const value = x => Number.isFinite(Number(x)) ? Number(x) : 0;
const sum = list => list.reduce((total,x) => total + value(x), 0);
const langIndex = lang => lang === 'it' ? 1 : 0;
const die = sides => 1 + Math.floor(Math.random() * sides);
const amt = (n,lang) => new Intl.NumberFormat(lang === 'it' ? 'it-IT' : 'en-US',{maximumFractionDigits:2}).format(n);
const roleFor = c => roles.find(role=>role.id === c.role);
const points = c => c.career?.[c.role] || {};
const inventory = c => Array.isArray(c.inventory) ? c.inventory : [];
const knownStat = (c,id) => Math.max(1,value(c.stats?.[id])+value(c.lifeEffects?.stats?.[id]));
const hasRank = (n,min,max) => Number.isInteger(n) && n >= min && n <= max;
const skillBase = id => id.split(':')[0];
const techniques = Object.keys(skills).filter(id=>skills[id].stat==='TECH' && !['basic','cybertech','electronics'].includes(id));
const viewState = new Map();
const sponsors = {military:['Covert military service','Servizio militare segreto'],syndicate:['Organized crime','Crimine organizzato'],corporate:['Corporation','Corporazione']};
function view(c) {
  if (!viewState.has(c.id)) viewState.set(c.id, {category:'gear',chosen:'kit',pick:'',custom:false});
  return viewState.get(c.id);
}

export function initialRules() {
  return {
    statMethod:'random', statPool:null, statDice:[], stats:Object.fromEntries(statIds.map(id=>[id,2])),
    career:{}, pickup:{}, soloStyle:'brawl', martialStyle:'', techChoices:['weaponsmith','aerotech','security'],
    payday:null, jobRoll:null, sponsor:'', sponsorTerms:'', inventory:[]
  };
}

function careerIds(c) {
  const role=roleFor(c);
  if (!role) return [];
  let list = role.career;
  if (role.id==='solo' && c.soloStyle==='martial') {
    const suffix=String(c.martialStyle || '').trim();
    list=list.map(id=>id==='brawl' ? (suffix ? 'martial:'+suffix : 'martial') : id);
  }
  if (role.id==='techie') list=[...list,...(Array.isArray(c.techChoices)? c.techChoices:[]).filter(id=>techniques.includes(id))];
  return ['special',...new Set(list)];
}

export function skillLabel(id,c,lang) {
  const l=langIndex(lang);
  if (id==='special') return roleFor(c)?.special[l] || (l?'Abilità speciale':'Special ability');
  const [base,...tail]=id.split(':');
  const label=skills[base]?.label[l] || base;
  const specialty=tail.join(':');
  return specialty ? label+' · '+(base==='language'?languageName(specialty,lang):specialty) : label;
}

export function skillTotals(c) {
  const result={};
  const add = (id,n) => {if (n) result[id]=value(result[id])+value(n)};
  const active=careerIds(c);
  for(const id of active) add(id,points(c)[id]);
  for(const [id,n] of Object.entries(c.pickup || {})) if(!active.includes(id)) add(id,n);
  for(const [id,n] of Object.entries(c.lifeEffects?.skills || {})) add(id,n);
  return result;
}

function purchasePoints(c) {
  return (value(c.stats?.INT) && value(c.stats?.REF)) ? knownStat(c,'INT')+knownStat(c,'REF') : 0;
}
function statBudget(c) {
  return c.statMethod==='fast' ? sum(c.statDice || []) : c.statPool;
}
function salary(c) {
  const n=points(c).special;
  return hasRank(n,1,10) ? (roleFor(c)?.pay[Math.max(0,n-5)] || 0) : 0;
}
export function finances(c) {
  const perMonth=salary(c);
  // p. 25: divide the die roll first, round down with a minimum modified roll of 1.
  const months=hasRank(c.payday,1,6) ? Math.max(1,Math.floor(c.payday/3)) : 0;
  const starting=perMonth*months;
  const adjustment=value(c.lifeEffects?.cash);
  const spent=sum(inventory(c).map(i=>i.price));
  // The employer provides up to 10,000 eb in cybernetics, never as spendable cash.
  const allowance=Object.hasOwn(sponsors,c.sponsor)?10000:0;
  const cyberCost=sum(inventory(c).filter(i=>(market[i.key]?.category || i.category)==='cyber').map(i=>i.price));
  const covered=Math.min(allowance,cyberCost);
  return {perMonth,months,starting,adjustment,spent,allowance,covered,balance:starting+adjustment-spent+covered};
}

function armorData(c) {
  const worn=inventory(c).filter(i=>i.worn && market[i.key]?.areas).map(i=>market[i.key]);
  const implanted=[];
  if(inventory(c).some(i=>i.key==='subdermal')) implanted.push({sp:18,areas:['torso']});
  if(inventory(c).some(i=>i.key==='skinweave')) implanted.push({sp:12,areas:Object.keys(locations),noLayerPenalty:true});
  const armor=[...implanted,...worn];
  const byArea=Object.fromEntries(Object.keys(locations).map(k=>[k,armor.filter(i=>i.areas.includes(k))]));
  const layers=Math.max(0,...Object.values(byArea).map(group=>group.filter(i=>!i.noLayerPenalty).length));
  const ev=sum(worn.map(i=>i.ev)) + layers*(layers-1)/2;
  const combined=(a,b)=>{
    if (!a) return b;
    const d=Math.abs(a-b);
    const bonus=[4,8,14,20,26].filter(limit=>d<=limit).length;
    return Math.max(a,b)+bonus;
  };
  return {ev, byArea, sp:Object.fromEntries(Object.entries(byArea).map(([k,group])=>[k,group.reduce((a,i)=>combined(a,i.sp),0)]))};
}

export function derived(c) {
  const hc=sum(inventory(c).map(i=>i.hl));
  const emp=knownStat(c,'EMP');
  const body=knownStat(c,'BODY')+(inventory(c).some(i=>i.key==='lace') ? 2 : 0);
  const run=knownStat(c,'MA')*3;
  const armor=armorData(c);
  const ref=Math.max(1,knownStat(c,'REF')-armor.ev);
  const boost=inventory(c).some(i=>i.key==='kerenzikov2')?2:inventory(c).some(i=>i.key==='kerenzikov1')?1:0;
  const pairedLegs=inventory(c).filter(i=>i.key==='cyberleg').length>=2;
  return {hc,humanity:emp*10-hc,emp:emp-Math.floor(hc/10),body,run,leap:pairedLegs?8:Math.max(1,Math.floor(run/4)),vertical:pairedLegs?6:null,
    carry:body*10,lift:body*40,save:body,btm:body>10 ? -5 : body===10 ? -4 : body>=8 ? -3 : body>=5 ? -2 : body>=3 ? -1 : 0,
    ref,armor,initiative:ref+boost+(c.role==='solo'?value(points(c).special):0)};
}

function allowedLoss(formula) {
  if (!formula) return [0];
  if (!String(formula).includes('D')) return [Number(formula)];
  const [count,divisor]=String(formula).split('D6');
  const n=Number(count), half=divisor==='/2';
  const offset=divisor.startsWith('+') ? Number(divisor) : 0;
  return [...new Set(Array.from({length:5*n+1},(_,i)=>half?Math.max(1,Math.floor((i+n)/2)):i+n+offset))];
}
function rollLoss(formula) {
  if(!String(formula).includes('D')) return Number(formula || 0);
  const [count,divisor]=formula.split('D6');
  const rolled=sum(Array.from({length:Number(count)},()=>die(6)));
  if(divisor==='/2') return Math.max(1,Math.floor(rolled/2));
  return rolled+(divisor.startsWith('+')?Number(divisor):0);
}
function matchingDice(c) {
  const rolled=c.statDice || [];
  return rolled.length===9 && rolled.every(n=>hasRank(n,3,10)) &&
    statIds.map(id=>c.stats?.[id]).sort((a,b)=>a-b).join(',') === [...rolled].sort((a,b)=>a-b).join(',');
}

export function ruleIssues(step,c,lang) {
  const l=langIndex(lang), issues=[];
  const issue=(en,it)=>issues.push(l?it:en);
  if (step==='stats') {
    if (!['random','fast','cinematic'].includes(c.statMethod)) issue('Choose a generation method.','Scegli un metodo di generazione.');
    if (statIds.some(id=>!hasRank(c.stats?.[id],2,10))) issue('Every initial attribute needs an integer from 2 to 10.','Ogni caratteristica iniziale richiede un valore intero da 2 a 10.');
    if (c.statMethod==='fast') {
      if (!matchingDice(c)) issue('Record nine fast rolls and assign each result once.','Registra nove tiri rapidi e assegna ogni risultato una volta.');
    } else {
      const min=c.statMethod==='random'?9:18;
      if (!hasRank(c.statPool,min,90)) issue('Record the point budget.','Registra il totale dei punti.');
      else if(c.statPool<18) issue('This roll cannot cover the nine minimum scores. Consult the referee or roll again.','Il tiro non copre il minimo delle nove caratteristiche. Consulta l’arbitro o ritira.');
      else if(sum(statIds.map(id=>c.stats?.[id]))!==c.statPool) issue('Assign exactly the available character points.','Distribuisci tutti e soli i punti caratteristica disponibili.');
    }
  }
  if (step==='skills') {
    const ids=careerIds(c), active=points(c), picks=Object.entries(c.pickup || {}).filter(([,n])=>value(n)!==0);
    if (!roleFor(c)) issue('Choose your role first.','Scegli prima il ruolo.');
    if (ids.length!==10) issue('Select ten distinct career skills, including the special ability.','Seleziona dieci abilità di carriera distinte, inclusa quella speciale.');
    if(c.role==='solo' && c.soloStyle==='martial' && !String(c.martialStyle || '').trim()) issue('Name your martial art.','Indica lo stile di arte marziale.');
    if (ids.some(id=>!hasRank(active[id] ?? 0,0,10)) || !hasRank(active.special,1,10)) issue('Set career ranks from 0 to 10 and the special ability from 1 to 10.','Assegna valori da 0 a 10 alle abilità di carriera e da 1 a 10 a quella speciale.');
    if(sum(ids.map(id=>active[id]))!==40) issue('Distribute all 40 career points.','Distribuisci tutti i 40 punti di carriera.');
    if(picks.some(([id,n])=>!Object.hasOwn(skills,skillBase(id)) || !hasRank(n,1,10) || ids.includes(id))) issue('Adjust incompatible pickup skills and keep each purchased rank within 1–10.','Correggi le abilità personali incompatibili e assegna livelli da 1 a 10.');
    if(sum(picks.map(([,n])=>n))!==purchasePoints(c)) issue('Allocate the pickup budget from INT + REF.','Distribuisci i punti personali ottenuti da INT + REF.');
  }
  if (step==='gear') {
    if (!salary(c)) issue('Set your role and special ability to determine your salary.','Imposta il ruolo e l’abilità speciale per determinare la paga.');
    if (!hasRank(c.payday,1,6) || !hasRank(c.jobRoll,1,6)) issue('Record both starting D6 rolls.','Registra entrambi i D6 iniziali.');
    if(finances(c).balance<0) issue('Your purchases exceed your available funds.','Gli acquisti superano i fondi disponibili.');
    if(derived(c).emp<=0) issue('At zero Empathy this character passes to the referee. Review the implants.','A Empatia zero il personaggio passa all’arbitro. Verifica gli impianti.');
    const items=inventory(c), counts=new Map(), decks=new Map(), usedBy=new Map();
    items.forEach((i,index)=>{
      counts.set(i.key,(counts.get(i.key) || 0)+1);
      if(market[i.key]?.capacity) decks.set(i.uid,{index,capacity:market[i.key].capacity});
      if(i.deck) usedBy.set(i.deck,(usedBy.get(i.deck) || 0)+value(market[i.key]?.mu));
    });
    const count=key=>counts.get(key) || 0;
    if(items.some(i=>market[i.key]?.requires && !count(market[i.key].requires))) issue('An installed option is missing its base implant.','A un’opzione installata manca l’impianto base.');
    if (items.filter(i=>market[i.key]?.requires==='eye').length>4*count('eye')) issue('Each cyberoptic supports four option slots.','Ogni cyberocchio dispone di quattro spazi per opzioni.');
    if(count('eye')>2 || ['processor','lace','skinweave','subdermal','audio','shoulders'].some(key=>count(key)>1)) issue('Review duplicate base implants.','Controlla i duplicati degli impianti base.');
    if(count('kerenzikov1')+count('kerenzikov2')+count('sandevistan')>1) issue('Choose one reflex booster system (p. 81).','Scegli un solo sistema di potenziamento dei riflessi (p. 81).');
    if(count('cyberleg')>2 || count('cyberarm')>2+2*Math.min(1,count('shoulders'))) issue('The cyberlimbs exceed the available mounts.','Gli arti cibernetici superano gli innesti disponibili.');
    if(count('hand')+count('hand-tool')>count('cyberarm') || count('foot')+count('foot-tool')>count('cyberleg')) issue('Check the number of hand or foot attachments.','Controlla il numero di mani e piedi collegati agli arti.');
    if (items.some(i=>!Array.isArray(i.label) || typeof i.price!=='number' || !Number.isFinite(i.price) || i.price<0 ||
      typeof i.hl!=='number' || !Number.isFinite(i.hl) || i.hl<0)) issue('An inventory entry has an invalid name, price or Humanity Cost.','Una voce dell’inventario ha nome, prezzo o costo in Umanità non valido.');
    if (items.some(i=>{
      const entry=market[i.key];
      return entry && (entry.category!==i.category || i.price!==entry.price+(surgeryFees[entry.surgery] || 0) || (!entry.humanity && i.hl!==0));
    })) issue('A standard item differs from its catalog entry. Record a table-approved variation as a custom item.','Una voce standard differisce dal catalogo. Registra le varianti concordate al tavolo come voci personalizzate.');
    if(items.some(i=>market[i.key]?.humanity && !allowedLoss(market[i.key].humanity).includes(i.hl))) issue('Check the recorded Humanity Cost against the implant dice.','Controlla il costo in Umanità registrato rispetto ai dadi dell’impianto.');
    if (Object.values(armorData(c).byArea).some(list=>list.length>3 || list.filter(x=>x.hard).length>1)) issue('Each body location permits up to three layers and one hard armor.','Ogni zona del corpo ammette fino a tre strati e una protezione rigida.');
    for (const [id,deck] of decks) {
      if((usedBy.get(id) || 0)>deck.capacity) issue('Deck '+(deck.index+1)+' exceeds its memory.','Il deck '+(deck.index+1)+' supera la memoria disponibile.');
    }
    if([...usedBy.keys()].some(id=>!decks.has(id))) issue('Choose an owned deck or store the program offline.','Scegli un deck posseduto o conserva il programma offline.');
  }
  return issues;
}

function options(ctx,entries,current) {
  return entries.map(([id,text])=>'<option value="'+ctx.esc(id)+'"'+(String(id)===String(current)?' selected':'')+'>'+ctx.esc(text)+'</option>').join('');
}
function field(name,control) {
  return '<label class="field rule-field"><span>'+name+'</span>'+control+'</label>';
}
function numberInput(data,n,min,max,step=1) {
  return '<input type="number" inputmode="'+(step===1?'numeric':'decimal')+'" '+data+' value="'+(Number.isFinite(n)?n:'')+'" min="'+min+'" max="'+max+'" step="'+step+'">';
}
function button(action,label,secondary=true) {
  return '<button type="button" class="button'+(secondary?' secondary':'')+'" data-rule-action="'+action+'">'+label+'</button>';
}
function panel(title,body,reference='') {
  return '<section class="panel rule-panel"><header class="rule-heading"><h3>'+title+'</h3>'+(reference?'<small>'+reference+'</small>':'')+'</header>'+body+'</section>';
}
function meters(rows) {
  return '<dl class="rule-meters">'+rows.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
}

function renderStats(ctx) {
  const {c,t,lang}=ctx,l=langIndex(lang),fast=c.statMethod==='fast',cinematic=c.statMethod==='cinematic';
  const method=field(t('Generation method','Metodo di generazione'),'<select data-rule="statMethod">'+options(ctx,[
    ['random',t('Random · roll a shared pool','Casuale · tira il totale da distribuire')],
    ['fast',t('Fast · assign nine dice','Rapido · assegna nove dadi')],
    ['cinematic',t('Cinematic · referee’s budget','Cinematografico · punti fissati dall’arbitro')]
  ],c.statMethod)+'</select>');
  let controls='';
  if (fast) {
    controls='<p>'+t('Roll nine D10, rerolling 1s and 2s. Assign the nine results in any order.','Tira nove D10 e ritira gli 1 e i 2. Assegna i nove risultati nell’ordine che preferisci.')+'</p>'+
      '<div class="rule-actions">'+button('fast-roll',t('Roll nine dice','Tira i nove dadi'))+'</div>'+
      '<details><summary>'+t('Use physical dice','Usa dadi fisici')+'</summary><div class="rule-actions">'+
      field(t('Nine results, separated by spaces','Nove risultati separati da spazi'),'<input data-rule="fast-manual" value="'+ctx.esc((c.statDice || []).join(' '))+'" placeholder="3 7 6 9 10 5 4 8 6">')+
      button('fast-manual',t('Apply results','Applica risultati'))+'</div><p data-rule-message="fast" role="status"></p></details>';
  } else {
    controls='<p>'+ (cinematic?t('The referee sets the total for this game. The core benchmarks range from 50 to 80 points.','L’arbitro stabilisce il totale per la partita. I valori di riferimento del manuale vanno da 50 a 80 punti.'):
      t('Roll 9D10 and add them, or record the total from your physical dice.','Tira 9D10 e sommali, oppure inserisci il totale ottenuto con i tuoi dadi.'))+'</p>'+
      '<div class="rule-actions">'+field(t('Point budget','Punti disponibili'),numberInput('data-rule="statPool"',c.statPool,cinematic?18:9,90))+
      (!cinematic?button('pool-roll',t('Roll 9D10','Tira 9D10')):'')+'</div>';
  }
  const scores=statIds.map(id=>field(ctx.esc(stats[id][l])+' <small>'+id+'</small>',fast?
    '<select data-stat-swap="'+id+'">'+options(ctx,[[id,'— '+(c.stats?.[id] || '—')+' —'],...statIds.filter(other=>other!==id).map(other=>[other,c.stats?.[other]+' ↔ '+other])],id)+'</select>':
    numberInput('data-stat="'+id+'"',c.stats?.[id],2,10))).join('');
  const total=sum(statIds.map(id=>c.stats?.[id]));
  const grid='<p>'+ (fast?t('Exchange an attribute with another to move a die without changing its value.','Scambia due caratteristiche per spostare un dado conservandone il risultato.'):
    t('Each score starts between 2 and 10. You can edit a suggested distribution.','Ogni punteggio iniziale va da 2 a 10. Puoi modificare la distribuzione suggerita.'))+'</p>'+
    '<div class="field-grid rule-stat-grid">'+scores+'</div>'+
    (!fast?'<div class="rule-actions">'+button('spread-stats',t('Distribute evenly','Distribuisci in modo uniforme'))+'</div>':'')+
    meters([[t('Assigned','Assegnati'),total],[t('Budget','Totale'),statBudget(c) || '—'],[t('Remaining','Rimanenti'),statBudget(c)?statBudget(c)-total:'—']]);
  return panel(t('Generate your scores','Genera i punteggi'),method+controls,'p. 25')+
    panel(t('Assign attributes','Assegna le caratteristiche'),grid,'pp. 26–29');
}

function renderSkills(ctx) {
  const {c,t,lang,esc}=ctx,l=langIndex(lang),role=roleFor(c);
  if (!role) return '<p class="tip">'+t('Choose a role to unlock its career package.','Scegli un ruolo per aprire il relativo pacchetto di carriera.')+'</p>';
  const list=careerIds(c), active=points(c);
  let choices='';
  if(c.role==='solo'){
    choices=field(t('Combat discipline','Disciplina di combattimento'),'<select data-rule="soloStyle">'+options(ctx,[['brawl',skills.brawl.label[l]],['martial',skills.martial.label[l]]],c.soloStyle)+'</select>');
    if(c.soloStyle==='martial') choices+=field(t('Martial art style','Stile marziale'),'<input data-rule="martialStyle" value="'+esc(c.martialStyle || '')+'">');
  }
  if(c.role==='techie'){
    choices='<div class="field-grid">'+[0,1,2].map(i=>field(t('Technical specialty','Specialità tecnica')+' '+(i+1),'<select data-tech="'+i+'">'+options(ctx,techniques.map(id=>[id,skillLabel(id,c,lang)]),c.techChoices?.[i])+'</select>')).join('')+'</div>';
  }
  const careerFields=list.map(id=>field(esc(skillLabel(id,c,lang)),numberInput('data-career="'+esc(id)+'"',active[id] ?? 0,id==='special'?1:0,10))).join('');
  const start='<p>'+t('Put 40 points into your role’s package. Your special ability also sets the salary bracket.','Distribuisci 40 punti nel pacchetto del ruolo. Il livello dell’abilità speciale determina anche la fascia di paga.')+'</p>'+choices+
    meters([[t('Points left','Punti residui'),40-sum(list.map(id=>active[id]))]])+
    '<div class="field-grid rule-skill-grid">'+careerFields+'</div><div class="rule-actions">'+
    button('suggest-career',t('Suggest a distribution','Suggerisci una distribuzione'))+'</div>';
  const picked=Object.entries(c.pickup || {}).filter(([,n])=>value(n)!==0);
  const spent=sum(picked.map(([,n])=>n));
  const optionsList=Object.keys(skills).filter(id=>!list.includes(id)).map(id=>[id,skillLabel(id,c,lang)+' · '+skills[id].stat]).sort((a,b)=>a[1].localeCompare(b[1],lang));
  const pickedId=view(c).pick || optionsList[0]?.[0];
  const baseId=optionsList.some(([id])=>id===pickedId)?pickedId:optionsList[0]?.[0];
  const pickupControls='<div class="rule-actions">'+field(t('Choose a pickup skill','Seleziona un’abilità personale'),'<select data-rule="pickup-select">'+options(ctx,optionsList,baseId)+'</select>')+
    (['martial','expert','language'].includes(baseId)?field(t('Specific style, field or language','Stile, materia o lingua'),'<input data-rule="specialty" maxlength="80">'):'')+
    button('add-pick',t('Add skill','Aggiungi abilità'))+'</div><p role="status" data-rule-message="skill"></p>';
  const pickupRows=picked.map(([id,n])=>'<div class="rule-entry">'+field(esc(skillLabel(id,c,lang))+(list.includes(id)?' · '+t('now in career','ora di carriera'):''),numberInput('data-pick="'+esc(id)+'"',n,0,10))+
    '<button type="button" class="button secondary" data-remove-pick="'+esc(id)+'" aria-label="'+esc(t('Remove','Rimuovi')+' '+skillLabel(id,c,lang))+'">×</button></div>').join('');
  const personal='<p>'+t('Spend INT + REF on skills outside your career. Record distinct languages and martial arts separately.','Spendi INT + REF in abilità esterne alla carriera. Registra separatamente lingue e stili marziali.')+'</p>'+
    meters([['INT + REF',purchasePoints(c)],[t('Points left','Punti residui'),purchasePoints(c)-spent]])+
    pickupControls+'<div class="rule-entries">'+pickupRows+'</div>';
  const bonus=Object.entries(c.lifeEffects?.skills || {}).filter(([,n])=>value(n));
  const lifeBonus=bonus.length?'<p class="tip">'+t('Lifepath bonuses','Bonus del Lifepath')+' · '+bonus.map(([id,n])=>esc(skillLabel(id,c,lang))+' +'+esc(n)).join(' · ')+'</p>':'';
  return panel(role.name[l]+' · '+t('Career skills','Abilità di carriera'),start,'pp. 43–44')+
    panel(t('Pickup skills','Abilità personali'),personal+lifeBonus,'pp. 45–46');
}

function itemTitle(i,l) {return Array.isArray(i.label) ? String(i.label[l] || i.label[0] || '—') : '—';}
function ruleItemNote(i,ctx) {
  const {t}=ctx,entry=market[i.key] || {};
  const data=[];
  if(entry.damage) data.push(entry.damage+' '+t('damage','danni'),entry.shots?entry.shots+' '+t('shots','colpi'):'', 'ROF '+entry.rate);
  if(entry.sp) data.push('SP '+entry.sp,'EV '+entry.ev);
  if(entry.capacity) data.push(entry.capacity+' MU');
  if(entry.mu) data.push(entry.mu+' MU');
  if(entry.humanity || i.hl) data.push('HL '+i.hl);
  if(implants[i.key]) data.push(t(...implants[i.key]));
  return data.filter(Boolean).join(' · ');
}

function renderGear(ctx) {
  const {c,t,lang,esc}=ctx,l=langIndex(lang),f=finances(c),d=derived(c),v=view(c),items=inventory(c);
  const money=n=>amt(n,lang)+' eb';
  const sponsor='<details'+(c.sponsor?' open':'')+'><summary>'+t('Optional employer-funded cyberware','Cyberware finanziato da un datore di lavoro (opzionale)')+'</summary><p>'+
    t('With the referee, choose an employer. You owe them long-term service in exchange for up to 10,000 eb in installed cyberware. The referee controls the consequences (pp. 93–94).',
      'Con l’arbitro, scegli un datore di lavoro. In cambio di un lungo vincolo di servizio puoi ottenere fino a 10.000 eb in cyberware installato. Le conseguenze spettano all’arbitro (pp. 93–94).')+'</p>'+
    field(t('Employer','Datore di lavoro'),'<select data-rule="sponsor">'+options(ctx,[['',t('Independent','Indipendente')],...Object.entries(sponsors).map(([id,label])=>[id,label[l]])],c.sponsor || '')+'</select>')+
    (c.sponsor?field(t('Terms known to the character','Condizioni note al personaggio'),'<input data-rule="sponsorTerms" maxlength="1000" value="'+esc(c.sponsorTerms || '')+'">')+
      meters([[t('Cyberware paid by employer','Cyberware a carico del datore'),money(f.covered)],[t('Cyberware credit left','Credito impianti residuo'),money(f.allowance-f.covered)]]):'')+'</details>';
  const cash= '<p>'+t('Your role and special ability set your monthly pay. Roll once for months paid and once for current employment.','Il ruolo e l’abilità speciale fissano la paga mensile. Tira un dado per i mesi pagati e uno per la situazione lavorativa.')+'</p>'+
    '<div class="rule-actions">'+field(t('Months paid · D6','Mesi pagati · D6'),numberInput('data-rule="payday"',c.payday,1,6))+
    field(t('Employment · D6','Occupazione · D6'),numberInput('data-rule="jobRoll"',c.jobRoll,1,6))+
    button('pay-roll',t('Roll both dice','Tira entrambi i dadi'))+'</div>'+
    '<p class="tip">'+t('Months paid = D6 ÷ 3, rounded down, minimum 1 (p. 25). A 5 or 6 on the second roll means the job just ended.','Mesi pagati = D6 ÷ 3, arrotondato per difetto, minimo 1 (p. 25). Con 5 o 6 sul secondo tiro hai appena perso il lavoro.')+'</p>'+
    meters([[t('Monthly pay','Paga mensile'),money(f.perMonth)],[t('Months paid','Mesi pagati'),f.months || '—'],
      [t('Employment','Occupazione'),!c.jobRoll?'—':c.jobRoll>4?t('Unemployed','Disoccupato'):t('Employed','Occupato')],
      [t('Starting funds','Fondi iniziali'),money(f.starting)],[t('Lifepath','Lifepath'),money(f.adjustment)]])+sponsor;
  const category=v.category || 'gear', filtered=Object.values(market).filter(it=>it.category===category);
  const chosen=market[v.chosen]?.category===category?market[v.chosen]:filtered[0];
  const shelf=field(t('Category','Categoria'),'<select data-rule="category">'+options(ctx,Object.entries(categories).map(([id,label])=>[id,label[l]]),category)+'</select>');
  const catalog=field(t('Item','Articolo'),'<select data-rule="chosen">'+options(ctx,filtered.map(it=>[it.key,it.label[l]+' · '+money(it.price)]),chosen?.key)+'</select>');
  let itemContent='';
  if(chosen){
    const details=[];
    if(chosen.humanity) details.push(t('Humanity roll','Costo in Umanità')+' '+chosen.humanity,
      t('Surgery fee','Costo intervento')+' '+money(surgeryFees[chosen.surgery]));
    if(chosen.requires) details.push(t('Requires','Richiede')+' '+market[chosen.requires].label[l]);
    if(implants[chosen.key]) details.push(implants[chosen.key][l]);
    if(chosen.mu || chosen.capacity) details.push((chosen.mu || chosen.capacity)+' MU');
    if(chosen.sp) details.push('SP '+chosen.sp,'EV '+chosen.ev,chosen.areas.map(key=>locations[key][l]).join(', '));
    if(chosen.damage) details.push(t('Damage','Danni')+' '+chosen.damage,'ROF '+chosen.rate);
    if(details.length) itemContent+='<p class="tip">'+details.map(esc).join(' · ')+'</p>';
    let lossControl='';
    if(chosen.humanity && allowedLoss(chosen.humanity).length>1) lossControl=field(t('Humanity result','Risultato Umanità'),'<select data-rule="loss">'+options(ctx,[['roll',t('Roll when installing','Tira all’installazione')],...allowedLoss(chosen.humanity).map(n=>[n,String(n)])],'roll')+'</select>');
    itemContent+='<div class="rule-actions">'+lossControl+button('buy',t('Add to inventory','Aggiungi all’inventario'),false)+'</div>';
  }
  const custom='<details class="rule-custom"><summary>'+t('Record another item from your book','Registra un’altra voce del manuale')+'</summary><p>'+
    t('Enter the table-approved total price, including installation for an implant. Use notes for other game values.','Inserisci il prezzo totale concordato al tavolo, compreso l’intervento per un impianto. Nelle note puoi registrare gli altri valori.')+'</p><div class="field-grid">'+
    field(t('Name','Nome'),'<input data-custom="name" maxlength="150">')+
    field(t('Total price (eb)','Prezzo totale (eb)'),numberInput('data-custom="price"',null,0,999999999,0.01))+
    field(t('Humanity lost','Umanità persa'),numberInput('data-custom="hl"',0,0,999,0.5))+
    field(t('Notes & book page','Note e pagina del manuale'),'<input data-custom="note" maxlength="1000">')+
    '</div>'+button('add-custom',t('Add entry','Aggiungi voce'))+'<p data-rule-message="custom" role="status"></p></details>';
  const store='<p>'+t('Select a category and compare the price with your remaining cash. For other items use the entry from your book.','Scegli una categoria e confronta il prezzo con il saldo. Per altri articoli puoi registrare la voce del tuo manuale.')+'</p>'+
    '<div class="field-grid">'+shelf+catalog+'</div>'+itemContent+custom;
  const decks=new Map();
  items.forEach((i,n)=>{if(market[i.key]?.capacity) decks.set(i.uid,itemTitle(i,l)+' #'+(n+1))});
  const held=items.map((i,index)=>{
    const label=itemTitle(i,l),entry=market[i.key] || {}, details=ruleItemNote(i,ctx);
    let controls='';
    if(entry.areas) controls='<label class="rule-check"><input type="checkbox" data-wear="'+index+'"'+(i.worn?' checked':'')+'>'+t('Worn','Indossata')+'</label>';
    if(entry.mu) {
      const offline=t('Offline storage','Archivio offline');
      if(v.assign===i.uid) controls=field(t('Stored on','Conservato su'),'<select data-deck="'+index+'">'+options(ctx,[['',offline],...decks],i.deck || '')+'</select>');
      else controls='<button class="button secondary" type="button" data-assign="'+index+'">'+esc(decks.get(i.deck) || offline)+' · '+t('Change','Cambia')+'</button>';
    }
    return '<li><div><strong>'+esc(label)+'</strong><span>'+esc(money(i.price))+(details?' · '+esc(details):'')+'</span>'+
      (i.note?'<span>'+esc(i.note)+'</span>':'')+'</div><div class="rule-actions">'+controls+'<button type="button" class="button secondary" data-remove-item="'+index+'" aria-label="'+esc(t('Remove','Rimuovi')+' '+label)+'">×</button></div></li>';
  }).join('');
  const list=meters([[t('Spent','Speso'),money(f.spent)],[t('Balance','Saldo'),money(f.balance)],[t('Humanity','Umanità'),amt(d.humanity,lang)],['EMP',d.emp]])+
    (held?'<ul class="rule-inventory">'+held+'</ul>':'<p>'+t('Your inventory is empty.','Il tuo inventario è vuoto.')+'</p>')+
    (items.some(i=>market[i.key]?.areas)?'<p class="tip">'+t('Wear armor in order from inner to outer layer. To change the order, remove and add the pieces again.','Indossa le protezioni nell’ordine di acquisto, dallo strato interno a quello esterno. Per riordinarle, rimuovi e riaggiungi i pezzi.')+'</p>':'');
  return panel(t('Income & starting cash','Reddito e fondi iniziali'),cash,'pp. 58–59')+
    panel(t('Browse equipment','Scegli l’equipaggiamento'),store,'pp. 61–93, 133–143')+
    panel(t('Inventory','Inventario'),list);
}

export function renderRules(step,ctx) {
  if(step==='stats') return renderStats(ctx);
  if(step==='skills') return renderSkills(ctx);
  if(step==='gear') return renderGear(ctx);
  return '';
}

export function bindRules(step,ctx,root) {
  const {t,lang}=ctx;
  let c={...ctx.c};
  const v=view(c), select=s=>root.querySelector(s);
  function listen(selector,event,callback) {
    for(const node of root.querySelectorAll(selector)) node.addEventListener(event,()=>callback(node));
  }
  function soft(fields) {
    c={...c,...fields};
    ctx.input(fields);
    const template=document.createElement('template');
    template.innerHTML=renderRules(step,{...ctx,c});
    const updated=template.content.querySelectorAll('.rule-meters');
    root.querySelectorAll('.rule-meters').forEach((current,i)=>{if(updated[i]) current.replaceChildren(...updated[i].childNodes)});
  }
  function numeric(node) {
    return node.value!=='' && node.validity.valid ? node.valueAsNumber : null;
  }
  function setCareer(fields,redraw) {
    const next={career:{...c.career,[c.role]:{...points(c),...fields}}};
    if(redraw) ctx.update(next); else soft(next);
  }
  function message(key,msg) {
    const node=select('[data-rule-message="'+key+'"]');
    if(node) node.textContent=msg;
  }
  function fastResults(dice) {
    ctx.update({statDice:dice,stats:Object.fromEntries(statIds.map((id,i)=>[id,dice[i]]))});
  }
  function append(item) {
    ctx.update({inventory:[...inventory(c),{uid:crypto.randomUUID(),...item}]});
  }

  listen('[data-rule="statMethod"]','change',node=>{
    const method=node.value;
    const pool=method==='cinematic' && !(c.statPool>=18) ? 50 : c.statPool;
    ctx.update({statMethod:method,statPool:pool});
  });
  listen('[data-rule="statPool"],[data-rule="payday"],[data-rule="jobRoll"]','input',node=>soft({[node.dataset.rule]:numeric(node)}));
  listen('[data-stat]','input',node=>soft({stats:{...c.stats,[node.dataset.stat]:numeric(node)}}));
  listen('[data-stat-swap]','change',node=>{
    const a=node.dataset.statSwap,b=node.value;
    ctx.update({stats:{...c.stats,[a]:c.stats[b],[b]:c.stats[a]}});
  });
  listen('[data-career]','input',node=>setCareer({[node.dataset.career]:numeric(node)},false));
  listen('[data-pick]','input',node=>{
    soft({pickup:{...c.pickup,[node.dataset.pick]:numeric(node)}});
  });
  listen('[data-remove-pick]','click',node=>{
    const next={...c.pickup};
    delete next[node.dataset.removePick];
    ctx.update({pickup:next});
  });
  listen('[data-tech]','change',node=>{
    const next=[...(c.techChoices || [])];
    next[Number(node.dataset.tech)]=node.value;
    ctx.update({techChoices:next});
  });
  listen('[data-rule="soloStyle"]','change',node=>ctx.update({soloStyle:node.value}));
  listen('[data-rule="sponsor"]','change',node=>ctx.update({sponsor:node.value}));
  listen('[data-rule="sponsorTerms"]','input',node=>ctx.input({sponsorTerms:node.value}));
  listen('[data-rule="martialStyle"]','change',node=>ctx.update({martialStyle:node.value.trim().slice(0,80)}));
  listen('[data-rule="pickup-select"]','change',node=>{v.pick=node.value;ctx.update({})});
  listen('[data-rule="category"],[data-rule="chosen"]','change',node=>{
    v[node.dataset.rule]=node.value;
    if(node.dataset.rule==='category') v.chosen=Object.values(market).find(i=>i.category===v.category)?.key;
    ctx.update({});
  });
  listen('[data-remove-item]','click',node=>{
    const items=[...inventory(c)];
    const [removed]=items.splice(Number(node.dataset.removeItem),1);
    ctx.update({inventory:items.map(i=>i.deck===removed.uid?{...i,deck:''}:i)});
  });
  listen('[data-wear],[data-deck]','change',node=>{
    const index=Number(node.dataset.wear ?? node.dataset.deck);
    const changes=node.dataset.wear!==undefined?{worn:node.checked}:{deck:node.value};
    if(node.dataset.deck!==undefined) v.assign='';
    ctx.update({inventory:inventory(c).map((i,n)=>n===index?{...i,...changes}:i)});
  });
  listen('[data-assign]','click',node=>{v.assign=inventory(c)[Number(node.dataset.assign)]?.uid;ctx.update({})});
  listen('[data-rule-action]','click',node=>{
    switch(node.dataset.ruleAction) {
      case 'pool-roll': {
        const dice=Array.from({length:9},()=>die(10));
        ctx.update({statPool:sum(dice)}); break;
      }
      case 'fast-roll': {
        const dice=Array.from({length:9},()=>{
          let n=die(10);
          while(n<=2) n=die(10);
          return n;
        });
        fastResults(dice); break;
      }
      case 'fast-manual': {
        const dice=select('[data-rule="fast-manual"]').value.trim().split(/[\s,;]+/).map(Number);
        if(dice.length!==9 || !dice.every(n=>hasRank(n,3,10))) {
          message('fast',t('Enter nine results from 3 to 10.','Inserisci nove risultati da 3 a 10.')); break;
        }
        fastResults(dice); break;
      }
      case 'spread-stats': {
        const pool=c.statPool;
        if(!hasRank(pool,18,90)) {
          ctx.notice?.(t('Set a budget from 18 to 90 first.','Prima imposta un totale da 18 a 90.')); break;
        }
        const base=Math.floor(pool/9),extra=pool%9;
        ctx.update({stats:Object.fromEntries(statIds.map((id,i)=>[id,base+(i<extra?1:0)]))}); break;
      }
      case 'suggest-career': {
        const ids=careerIds(c);
        if(ids.length!==10) {ctx.notice?.(t('Choose ten distinct skills first.','Prima scegli dieci abilità distinte.'));break;}
        const preset=Object.fromEntries(ids.map((id,i)=>[id,i===0?6:i===9?2:4]));
        setCareer(preset,true); break;
      }
      case 'add-pick': {
        let id=select('[data-rule="pickup-select"]').value;
        const spec=select('[data-rule="specialty"]');
        if(spec){
          if(!spec.value.trim()){message('skill',t('Enter a specialty.','Indica una specializzazione.'));break;}
          id+=':'+spec.value.trim().slice(0,80);
        }
        if(careerIds(c).includes(id) || value(c.pickup?.[id])>0) {
          message('skill',t('This skill is already in your list.','Questa abilità è già presente.'));break;
        }
        ctx.update({pickup:{...c.pickup,[id]:1}});break;
      }
      case 'pay-roll': ctx.update({payday:die(6),jobRoll:die(6)});break;
      case 'buy': {
        const entry=market[select('[data-rule="chosen"]').value];
        if(!entry) break;
        const loss=select('[data-rule="loss"]')?.value || 'roll';
        const hl=loss==='roll'?rollLoss(entry.humanity):value(loss);
        append({key:entry.key,label:entry.label,category:entry.category,hl,price:entry.price+(surgeryFees[entry.surgery] || 0),
          ...(entry.areas?{worn:true}:{}),...(entry.mu?{deck:''}:{})});break;
      }
      case 'add-custom': {
        const get=k=>select('[data-custom="'+k+'"]');
        const name=get('name').value.trim(), price=numeric(get('price')), hl=numeric(get('hl'));
        if(!name || price===null || hl===null){
          message('custom',t('Enter a name and a valid price and Humanity Cost.','Inserisci nome, prezzo e costo in Umanità validi.'));break;
        }
        append({key:'custom',label:[name,name],category:v.category,price,hl,note:get('note').value.trim()});break;
      }
    }
  });
}

export function rulesSummary(c,lang) {
  const l=langIndex(lang),tr=(a,b)=>l?b:a, d=derived(c), f=finances(c);
  const items=inventory(c), totals=skillTotals(c), money=n=>amt(n,lang)+' eb';
  const base=statIds.map(id=>{
    const n=c.stats?.[id], current=id==='EMP'?d.emp:id==='REF'?d.ref:id==='BODY'?d.body:knownStat(c,id);
    return id+' '+(n ?? '—')+(n!=null && current!==n?' → '+current:'');
  }).join(' · ');
  const rowSkills=Object.entries(totals).filter(([,n])=>value(n)).map(([id,n])=>skillLabel(id,c,lang)+' +'+n).join(' · ');
  const armor=Object.keys(locations).map(k=>locations[k][l]+' '+d.armor.sp[k]).join(' · ');
  const positions=new Map(items.map((i,index)=>[i.uid,index]));
  const gear=items.map((i,index)=>{
    const note=ruleItemNote(i,{t:tr}),deck=positions.get(i.deck);
    return '#'+(index+1)+' '+itemTitle(i,l)+' ('+money(i.price)+')'+(note?' · '+note:'')+
      (market[i.key]?.areas?' · '+(i.worn?tr('worn','indossata'):tr('carried','trasportata')):'')+
      (deck>=0?' → #'+(deck+1):'')+(i.note?' · '+i.note:'');
  });
  const result=[
    [tr('Attributes (base → current)','Caratteristiche (base → attuale)'),base],
    [tr('Movement','Movimento'),tr('Run','Corsa')+' '+d.run+' m · '+tr('Leap','Salto')+' '+d.leap+' m'+(d.vertical?' · '+tr('Vertical','Verticale')+' '+d.vertical+' m':'')],
    [tr('Body','Costituzione'),tr('Carry','Trasporto')+' '+d.carry+' kg · '+tr('Lift','Sollevamento')+' '+d.lift+' kg · SAVE '+d.save+' · BTM '+d.btm],
    [tr('Humanity','Umanità'),amt(d.humanity,lang)+' · HL '+amt(d.hc,lang)+' · EMP '+d.emp],
    [tr('Skills (rank)','Abilità (livello)'),rowSkills || '—'],
    [tr('Funds','Fondi'),money(f.balance)+' · '+tr('Salary','Paga')+' '+money(f.perMonth)+'/'+tr('month','mese')+' · '+tr('Spent','Speso')+' '+money(f.spent)],
    [tr('Employment','Occupazione'),!c.jobRoll?'—':c.jobRoll>4?tr('Unemployed','Disoccupato'):tr('Employed','Occupato')],
    [tr('Armor','Armatura'),armor+' · EV '+d.armor.ev],
    [tr('Initiative','Iniziativa'),'1D10 + '+d.initiative+(items.some(i=>i.key==='sandevistan')?' (+3 '+tr('while active','se attivo')+')':'')],
    [tr('Equipment','Equipaggiamento'),gear.join('\n') || '—']
  ];
  if(f.allowance) result.push([tr('Cyberware employer','Datore di lavoro per gli impianti'),sponsors[c.sponsor][l]+' · '+money(f.covered)+' / '+money(f.allowance)+(c.sponsorTerms?' · '+c.sponsorTerms:'')]);
  return result;
}
