import {langGroups, languageName, tables} from './story-data.js';
import {roles, skills} from './rules-data.js';
import {skillLabel, skillTotals} from './rules.js';

const sections = [
  ['style','Origins & style','Origini e stile'], ['family','Family','Famiglia'],
  ['drive','Motivations','Motivazioni'], ['years','Life events','Eventi di vita']
];
const styleKeys = ['origin', 'clothing', 'hair', 'detail'];
const driveKeys = ['trait','value','person','outlook','possession'];
const siblingsKeys = ['sex','order','regard'];
const ui = new Map();
const local = (pair,lang) => pair?.[lang === 'it' ? 1 : 0] || '';
const roll = sides => 1 + Math.floor(Math.random() * sides);
const allowedAge = age => Number.isSafeInteger(age) && age >= 16;
const list = object => object && typeof object === 'object' && !Array.isArray(object) ? object : {};
const text = value => typeof value === 'string' ? value.trim() : '';
const result = (key,n,lang) => local(tables[key]?.rows[n - 1],lang);
const isChoice = (key,value) => Number.isInteger(value) && Boolean(tables[key].rows[value-1]);
const label = (key,lang) => local(tables[key].title,lang);
const rolls = key => tables[key].faces[roll(tables[key].faces.length)-1];
const languages = origin => langGroups[origin-1] || [];

export function initialStory() {
  return {handle:'', realName:'', pronouns:'', age:null, appearance:'', demeanor:'',
    story:{profile:{}, siblings:{}, events:{}, notes:''}, portrait:null,
    lifeEffects:{cash:0, stats:{}, skills:{}}};
}

function view(c) {
  if (!ui.has(c.id)) ui.set(c.id,{section:'style', year:17});
  const state = ui.get(c.id);
  if (allowedAge(c.age)) state.year = Math.max(17, Math.min(c.age, state.year));
  return state;
}
function story(c) {
  const s = list(c.story);
  return {...s, profile:list(s.profile), siblings:list(s.siblings), events:list(s.events)};
}
function familyKeys(p) {
  return ['family','parents',...(p.parents === 2 ? ['parentFate'] : []),'status',
    ...(p.status === 1 ? ['tragedy'] : []),'childhood','siblingCount'];
}
function siblingsCount(p) { return isChoice('siblingCount',p.siblingCount) && p.siblingCount < 8 ? p.siblingCount : 0; }

function eventKeys(e) {
  const keys=['kind'];
  if (e.kind === 1) {
    keys.push('fortune');
    if (e.fortune === 1) {
      keys.push('loss');
      const detail = ({1:'amount',2:'months',4:'betrayal',5:'accident',6:'bereavement',
        7:'accusation',8:'pursuit',9:'corp',10:'injury'})[e.loss];
      if (detail) keys.push(detail);
      if (e.loss === 5 && [2,3].includes(e.accident)) keys.push('months');
      keys.push('response');
    }
    if (e.fortune === 2) {
      keys.push('win');
      if (e.win === 1) keys.push('connection');
      if ([2,3].includes(e.win)) keys.push('amount');
    }
  }
  if (e.kind === 2) {
    keys.push('relation','sex');
    if (e.relation === 1) keys.push('friend');
    if (e.relation === 2) {
      keys.push('enemy','cause');
      if (e.cause === 5) keys.push('scar');
      keys.push('anger','encounter','reach');
    }
  }
  if (e.kind === 3) {
    keys.push('romance');
    if (e.romance === 2) keys.push('ending','feelings');
    if (e.romance === 3) keys.push('obstacle');
  }
  return keys;
}
const isWin = (e,...options) => e.kind === 1 && e.fortune === 2 && options.includes(e.win);
const isLoss = (e,...options) => e.kind === 1 && e.fortune === 1 && options.includes(e.loss);
const teacher = e => isWin(e,4,5,10);
function trainingOptions(win) {
  if (win === 4) return ['martial'];
  if (win === 5) return Object.keys(skills).filter(key => skills[key].stat === 'INT');
  return ['archery','sword','handgun','heavy','melee','rifle','smg'];
}
function trainingId(e) {
  if (!teacher(e) || !trainingOptions(e.win).includes(e.training)) return '';
  if (['martial','expert','language'].includes(e.training)) {
    const subject=text(e.subject);
    return subject ? e.training+':'+subject : '';
  }
  return e.training;
}
function currentEvents(c) {
  if (!allowedAge(c.age)) return [];
  return Object.entries(story(c).events).filter(([yr,e]) => {
    const n=Number(yr);
    return String(n) === yr && Number.isInteger(n) && n >= 17 && n <= c.age && e && typeof e === 'object';
  }).sort((a,b) => Number(a[0])-Number(b[0]));
}
function validEvent(e) {
  return eventKeys(e).every(key=>isChoice(key,e[key])) && (!teacher(e) || Boolean(trainingId(e)));
}
function fillFields(data, keysFn) {
  const filled = {...data};
  // Later choices can reveal new rows. Take one unresolved roll at a time.
  for (;;) {
    const key = keysFn(filled).find(k=>!isChoice(k,filled[k]));
    if (!key) return filled;
    filled[key]=rolls(key);
  }
}
function completeEvent(event) {
  const e=fillFields(list(event),eventKeys);
  if (teacher(e) && !trainingId(e)) {
    e.training = e.win === 4 ? 'martial' : e.win === 5 ? 'education' : 'handgun';
    if (e.win === 4 && !text(e.subject)) e.subject='Aikido';
  }
  return e;
}
function completeProfile(s,group) {
  const keysFn = group === 'style' ? ()=>styleKeys : group === 'family' ? familyKeys : ()=>driveKeys;
  const profile=fillFields(s.profile,keysFn);
  const siblings={...s.siblings};
  if (group === 'style' && !languages(profile.origin).includes(profile.language)) {
    const choices=languages(profile.origin);
    profile.language=choices[roll(choices.length)-1];
  }
  if (group === 'family') for(let i=1;i<=siblingsCount(profile);i++) {
    siblings[i]=fillFields(list(siblings[i]),()=>siblingsKeys);
  }
  return {...s,profile,siblings};
}

export function storyEffects(c) {
  const effects={cash:0,stats:{},skills:{}};
  const p=story(c).profile;
  if (languages(p.origin).includes(p.language)) effects.skills['language:'+p.language]=8;
  const purchased=skillTotals({...c,lifeEffects:{}});
  function modify(stat,n) { effects.stats[stat]=(effects.stats[stat] || 0)+n; }
  for(const [,e] of currentEvents(c)) {
    if (isChoice('amount',e.amount)) {
      if (isWin(e,2,3)) effects.cash+=e.amount*100;
      if (isLoss(e,1) && e.debt !== true) effects.cash-=e.amount*100;
    }
    if (isLoss(e,3)) modify('REF',-1);
    if (isLoss(e,5) && e.accident===1) modify('ATTR',-5);
    if (isLoss(e,10)) {
      if ([1,3].includes(e.injury)) modify('REF',-1);
      if ([2,3].includes(e.injury)) modify('COOL',-1);
    }
    const skill=trainingId(e);
    if (skill) {
      const current=(effects.skills[skill] || 0) + (purchased[skill] || 0);
      effects.skills[skill]=(effects.skills[skill] || 0) + (current > 0 ? 1 : 2);
    }
  }
  return effects;
}
function trouble(s,section) {
  const p=s.profile;
  if (section==='style') return !styleKeys.every(k=>isChoice(k,p[k])) || !languages(p.origin).includes(p.language);
  if (section==='drive') return !driveKeys.every(k=>isChoice(k,p[k]));
  if (section==='family') {
    if (!familyKeys(p).every(k=>isChoice(k,p[k]))) return true;
    for(let i=1;i<=siblingsCount(p);i++) if (!siblingsKeys.every(k=>isChoice(k,s.siblings[i]?.[k]))) return true;
  }
  return false;
}
function lifeProgress(c,lang) {
  const it=lang==='it', s=story(c), missing={};
  for(const [key,en,itTitle] of sections.slice(0,3)) {
    if (trouble(s,key)) missing[key]=it?'Completa la sezione «'+itTitle+'».':'Finish the '+en.toLowerCase()+' section.';
  }
  let firstMissingYear=17;
  if (!allowedAge(c.age)) {
    missing.years=it?'Indica l’età nella tappa Identità.':'Set the character’s age in Identity.';
  } else {
    const complete=currentEvents(c).filter(([,e])=>validEvent(e));
    const remaining=c.age-16-complete.length;
    if (remaining>0) {
      // Only scan stored years. An arbitrarily large age should cost no extra time.
      for(const [year] of complete) {
        if (Number(year)!==firstMissingYear) break;
        firstMissingYear++;
      }
      missing.years=it?'Completa l’evento dei '+firstMissingYear+' anni. Anni mancanti: '+remaining+'.':
        'Complete the event at age '+firstMissingYear+'. Years remaining: '+remaining+'.';
    }
  }
  return {missing,firstMissingYear};
}

export function advanceLife(c,lang) {
  const {missing,firstMissingYear}=lifeProgress(c,lang);
  const state=view(c), incomplete=Object.keys(missing);
  if (!incomplete.length) return {done:true,issues:[]};

  // A visit to the final tab is also a review of any earlier chapter skipped manually.
  if (state.section==='years') {
    state.section=incomplete[0];
    if (state.section==='years') state.year=firstMissingYear;
    return {done:false,issues:[missing[state.section]]};
  }
  if (missing[state.section]) return {done:false,issues:[missing[state.section]]};

  const order=sections.map(([key])=>key);
  const next=order.slice(order.indexOf(state.section)+1).find(key=>missing[key]);
  state.section=next || incomplete[0];
  if (state.section==='years') state.year=firstMissingYear;
  return {done:false,issues:[]};
}

export function storyIssues(step,c,lang) {
  const it=lang==='it', issues=[];
  if (step === 'identity') {
    if (!text(c.handle)) issues.push(it?'Scegli un nome di strada.':'Choose a street name.');
    if (!allowedAge(c.age)) issues.push(it?'Indica un’età intera a partire dai 16 anni.':'Enter a whole-number age of 16 or older.');
  }
  if (step==='life') return Object.values(lifeProgress(c,lang).missing);
  return issues;
}

function eventSummary(e,c,lang) {
  let bits=eventKeys(e).map(key=>result(key,e[key],lang)).filter(Boolean);
  if (e.kind===1) {
    bits=eventKeys(e).filter(key=>!['kind','fortune','amount','months'].includes(key)).map(key=>result(key,e[key],lang)).filter(Boolean);
    if (eventKeys(e).includes('amount') && isChoice('amount',e.amount)) {
      bits.push(e.amount*100+' eb'+(isLoss(e,1) && e.debt ? (lang==='it'?' di debito':' debt') : ''));
    }
    if (eventKeys(e).includes('months') && isChoice('months',e.months)) bits.push(e.months+(lang==='it'?' mesi':' months'));
    if (trainingId(e)) bits.push(skillLabel(trainingId(e),c,lang));
  }
  if (e.kind===2 || e.kind===3) bits=bits.slice(1);
  if ((e.kind===2 || e.kind===3) && text(e.name)) bits.push(text(e.name));
  if (text(e.note)) bits.push(text(e.note));
  return bits.filter(Boolean).join(' · ');
}
export function storySummary(c,lang) {
  const it=lang==='it', s=story(c), p=s.profile;
  const pair=(en,itLabel,value)=>[it?itLabel:en,value];
  const joined=keys=>keys.map(k=>result(k,p[k],lang)).filter(Boolean).join(' · ');
  const rows=[
    pair('Street name','Nome di strada',text(c.handle)),pair('Legal name','Nome anagrafico',text(c.realName)),
    pair('Age','Età',allowedAge(c.age)?String(c.age):''),pair('Pronouns','Pronomi',text(c.pronouns)),
    pair('Appearance','Aspetto',text(c.appearance)),pair('Attitude','Atteggiamento',text(c.demeanor)),
    pair('Style','Stile',joined(['clothing','hair','detail'])),pair('Roots','Radici',result('origin',p.origin,lang)),
    pair('Languages','Lingue',languages(p.origin).includes(p.language) ? languageName(p.language,lang)+' (+8) · Streetslang' : ''),
    pair('Family','Famiglia',joined(familyKeys(p))),pair('Motivations','Motivazioni',joined(driveKeys))
  ];
  for(let i=1;i<=siblingsCount(p);i++) {
    const relative=s.siblings[i] || {};
    rows.push([it?'Familiare '+i:'Sibling '+i,[text(relative.name),...siblingsKeys.map(k=>result(k,relative[k],lang))].filter(Boolean).join(' · ')]);
  }
  for(const [year,e] of currentEvents(c)) rows.push([it?'A '+year+' anni':'Age '+year,eventSummary(e,c,lang)]);
  rows.push(pair('Backstory notes','Note sul passato',text(s.notes)));
  return rows.filter(([,v])=>v);
}

export function portraitPrompt(c,lang) {
  const it=lang==='it', s=story(c), p=s.profile;
  const role=roles.find(r=>r.id===c.role), roleName=local(role?.name,lang);
  const lines=[it?'Crea un ritratto verticale originale per il mio personaggio di Cyberpunk 2020, il gioco di ruolo da tavolo.':'Create an original vertical portrait of my Cyberpunk 2020 tabletop roleplaying character.'];
  function add(en,itLabel,parts) {
    const v=parts.filter(Boolean).join(' · ');
    if (v) lines.push((it?itLabel:en)+' — '+v+'.');
  }
  add('Identity','Identità',[text(c.handle),roleName,allowedAge(c.age)?c.age+(it?' anni':' years old'):'',text(c.pronouns)]);
  add('Physical appearance','Aspetto fisico',[text(c.appearance),...['clothing','hair','detail'].map(k=>result(k,p[k],lang))]);
  add('Expression and body language','Espressione e postura',[text(c.demeanor),result('trait',p.trait,lang),result('value',p.value,lang)]);
  const ranked=Object.entries(skillTotals(c)).filter(([k,n])=>n>0 && !k.startsWith('language:')).sort((a,b)=>b[1]-a[1]).slice(0,4);
  add('Skills to suggest through posture or setting','Abilità da suggerire con posa o ambientazione',ranked.map(([id])=>skillLabel(id,c,lang)));
  const items=Array.isArray(c.inventory)?c.inventory:[];
  add('Personal equipment and implants (show only externally visible details)','Dotazione e impianti (mostra solo ciò che è visibile)',
    [...new Set(items.filter(i=>i && i.category!=='living').map(i=>Array.isArray(i.label)?local(i.label,lang):text(i.label)))]);
  const events=currentEvents(c).filter(([,e])=>e.kind && e.kind!==4);
  const recent=events.at(-1);
  add('Background','Passato',[result('childhood',p.childhood,lang),result('possession',p.possession,lang),
    recent?eventSummary(recent[1],c,lang):'',text(s.notes)]);
  if (c.portrait) lines.push(it?'Usa la foto che allego come riferimento per la fisionomia: conserva proporzioni del viso, lineamenti ed espressione riconoscibili, e integra i dettagli del personaggio descritti qui.':'Use the photo I am attaching as a facial reference. Preserve recognizable proportions, features and expression, and incorporate the character details given here.');
  lines.push(it?'Componi un’inquadratura a mezzo busto con volto leggibile e una luce netta. Traduci un dettaglio del passato in un piccolo segno sugli abiti o sullo sfondo. Usa inchiostro nero, tratteggio e retino da stampa su carta avorio, con un solo accento rosso. Tieni il ritratto privo di scritte, loghi e cornici.':
    'Frame a waist-up portrait with a legible face and a strong single light source. Turn one detail from the backstory into a small mark on clothing or the background. Use black ink, crosshatching and print halftones on warm paper with a single red accent. Leave lettering, logos and frames out of the picture.');
  return lines.join('\n\n');
}

function textField(ctx, key, title, opts={}) {
  const {esc}=ctx, id='story-'+key;
  const attrs=' id="'+id+'" '+(key==='handle'?'maxlength="512" ':'')+(opts.attr || 'data-personal="'+key+'"');
  const val=esc(opts.value ?? ctx.c[key] ?? '');
  const placeholder=opts.hint ? ' placeholder="'+esc(opts.hint)+'"' : '';
  const input=opts.multiline ? '<textarea'+attrs+placeholder+' rows="3">'+val+'</textarea>' :
    '<input type="text"'+attrs+placeholder+' value="'+val+'">';
  return '<label class="field'+(opts.full?' story-wide':'')+'" for="'+id+'"><span>'+esc(title)+'</span>'+input+'</label>';
}
function button(id,title,more='') {
  return '<button type="button" class="button secondary story-action" id="story-btn-'+id+'" data-story-action="'+id+'" '+more+'>'+title+'</button>';
}
function textInput(labelText,attrs,value,esc) {
  return '<label class="field"><span>'+labelText+'</span><input type="text" '+attrs+' value="'+esc(value || '')+'"></label>';
}
function identity(ctx) {
  const {t,esc,c}=ctx;
  return `<div class="panel story-panel"><div class="field-grid">
    ${textField(ctx,'handle',t('Street name','Nome di strada'),{hint:t('e.g. Longwave','es. Onda Lunga')})}
    ${textField(ctx,'realName',t('Legal name (optional)','Nome anagrafico (facoltativo)'))}
    <div class="field"><label for="story-age">${t('Age','Età')}</label><span class="story-age"><input id="story-age" type="number" min="16" step="1" inputmode="numeric" data-personal="age" value="${esc(c.age)}">${button('age',t('Roll 2D6 + 16','Tira 2D6 + 16'))}</span></div>
    ${textField(ctx,'pronouns',t('Pronouns (optional)','Pronomi (facoltativi)'))}
    ${textField(ctx,'appearance',t('Physical appearance (optional)','Aspetto fisico (facoltativo)'),{full:true,multiline:true,hint:t('Build, complexion, scars, a detail a witness would remember…','Corporatura, carnagione, cicatrici, un dettaglio che resterebbe impresso a un testimone…')})}
    ${textField(ctx,'demeanor',t('Posture and attitude (optional)','Postura e atteggiamento (facoltativi)'),{full:true,hint:t('How do they enter a room?','Come entra in una stanza?')})}
  </div></div>`;
}
function options(ctx,items,value) {
  const {t,esc}=ctx;
  return '<option value="">'+t('Choose…','Scegli…')+'</option>'+items.map(([id,word])=>
    '<option value="'+esc(id)+'"'+(String(id)===String(value)?' selected':'')+'>'+esc(word)+'</option>').join('');
}
function choice(ctx,key,n,scope='profile',index='') {
  const {lang}=ctx, {rows}=tables[key], id=scope+'-'+index+key;
  const opts=options(ctx,rows.map((pair,i)=>{
    const dice=tables[key].faces.flatMap((outcome,face)=>outcome===i+1?[face+1]:[]);
    let hint=String(dice[0]);
    if (dice.length>1) hint=dice.at(-1)-dice[0]===dice.length-1 ? dice[0]+'–'+dice.at(-1) : dice.join('/');
    return [i+1,hint+' · '+local(pair,lang)];
  }),n);
  return `<label class="field" for="story-${id}"><span>${label(key,lang)}</span><select id="story-${id}" data-scope="${scope}" data-choice="${key}" data-index="${index}">${opts}</select></label>`;
}
function panel(ctx,title,desc,action,fields) {
  return '<section class="panel story-panel"><div class="story-panel-head"><div><h3>'+title+'</h3><p>'+desc+'</p></div>'+(action || '')+'</div>'+fields+'</section>';
}
function profileForm(ctx,s,section) {
  const {t,lang,esc}=ctx,p=s.profile;
  const keys=section==='family'?familyKeys(p):section==='drive'?driveKeys:styleKeys;
  let fields=keys.map(key=>choice(ctx,key,p[key])).join('');
  let extra='';
  if (section==='style' && p.origin) {
    const choices=languages(p.origin), id='story-language';
    fields+=`<label class="field" for="${id}"><span>${t('Native language (+8)','Lingua madre (+8)')}</span><select id="${id}" data-language>${options(ctx,choices.map(name=>[name,languageName(name,lang)]),p.language)}</select></label>`;
    extra='<p class="story-hint">'+t('You also speak Streetslang.','Conosci anche lo Streetslang.')+'</p>';
  }
  if (section==='family' && siblingsCount(p)) {
    extra=Array.from({length:siblingsCount(p)},(_,i)=>{
      const index=i+1, sibling=s.siblings[index] || {};
      return `<fieldset class="story-relative"><legend>${t('Sibling','Familiare')} ${index}</legend><div class="field-grid">
        ${siblingsKeys.map(k=>choice(ctx,k,sibling[k],'sibling',index)).join('')}
        ${textInput(t('Name (optional)','Nome (facoltativo)'),`data-sibling-name="${index}"`,sibling.name,esc)}
      </div></fieldset>`;
    }).join('');
  }
  const desc=section==='style' ? t('Choose your roots and the look people remember. Core book, p. 34.','Scegli le tue radici e i dettagli che ti rendono riconoscibile. Manuale, p. 34.') :
    section==='family' ? t('Follow the branches that apply to your family. Core book, p. 35.','Segui le domande che riguardano la tua famiglia. Manuale, p. 35.') :
      t('Choose who matters to you and what you would risk for them. Core book, p. 36.','Scegli chi conta per te e che cosa saresti disposto a rischiare. Manuale, p. 36.');
  const action=button('fill-section',t('Roll missing choices','Tira le scelte mancanti'));
  return panel(ctx,local(sections.find(row=>row[0]===section).slice(1),lang),desc,action,'<div class="field-grid">'+fields+'</div>'+extra);
}
function trainingForm(ctx,e) {
  const {t,lang,esc}=ctx;
  const ids=trainingOptions(e.win);
  const a=options(ctx,ids.map(id=>[id,local(skills[id].label,lang)]),e.training);
  const specificity=['martial','expert','language'].includes(e.training);
  return `<label class="field"><span>${t('Skill learned','Abilità appresa')}</span><select id="story-training" data-training>${a}</select></label>
    ${specificity?textInput(t('Style, language or specialty','Stile, lingua o specialità'),'data-event-text="subject" id="story-subject"',e.subject,esc):''}
    <p class="story-hint story-wide">${t('Adds +1 to a known skill, or starts a new one at +2.','Aggiunge +1 a un’abilità conosciuta o introduce una nuova abilità a +2.')}</p>`;
}
function eventBenefit(e,t) {
  if (isWin(e,6)) return t('A corporate executive owes you one favor.','Un dirigente corporativo ti deve un favore.');
  if (isWin(e,7,9)) return t('Once a month, call in a favor equivalent to Family +2.','Una volta al mese puoi chiedere un favore equivalente a Famiglia +2.');
  if (isWin(e,8)) return t('Your contact provides inside information at Streetwise +2 on police matters.','Il contatto ti dà informazioni interne equivalenti a Conoscenza della strada +2 sulle questioni di polizia.');
  if (isLoss(e,3)) return 'REF −1';
  if (isLoss(e,5) && e.accident===1) return 'ATTR −5';
  if (isLoss(e,10)) return ['', 'REF −1', 'COOL −1', 'REF −1 · COOL −1'][e.injury] || '';
  if (isLoss(e,5) && e.accident===4) return t('Nightly chance of a nightmare: 8 in 10.','Ogni notte la probabilità di avere un incubo è 8 su 10.');
  return '';
}
function timeline(ctx,s) {
  const {c,t,lang,esc}=ctx, {year}=view(c);
  const filled=currentEvents(c).filter(([,e])=>validEvent(e)).length;
  const valid=allowedAge(c.age), last=valid?c.age:16, due=last-16;
  let body='';
  if (!valid || c.age===16) body='<p>'+(!valid?t('Set your age in Identity to unlock your timeline.','Indica l’età nella tappa Identità per aprire la cronologia.'):
    t('At 16 your timeline is ready. Your first annual event comes at 17.','A 16 anni la cronologia è già completa. Il primo evento annuale arriva a 17 anni.'))+'</p>';
  else {
    const e=list(s.events[year]);
    const note=textInput(t('Personal detail (optional)','Dettaglio personale (facoltativo)'),'data-event-text="note" id="story-event-note"',e.note,esc);
    const contactName=(e.kind===2 || e.kind===3)?textInput(t('Their name (optional)','Il suo nome (facoltativo)'),'data-event-text="name" id="story-person-name"',e.name,esc):'';
    const benefit=eventBenefit(e,t);
    body=`<div class="story-year-bar">
      ${button('prev-year',t('Previous year','Anno precedente'),year<=17?'disabled':'')}
      <label class="field"><span>${t('Age at event','Età all’evento')}</span><input type="number" min="17" max="${last}" id="story-year" value="${year}"></label>
      ${button('next-year',t('Next year','Anno seguente'),year>=last?'disabled':'')}
    </div><div class="story-year-status"><strong>${filled} / ${due} ${t('years recorded','anni registrati')}</strong>
    ${button('fill-year',t('Roll this year’s missing choices','Tira le scelte mancanti dell’anno'))}</div>
    <div class="field-grid">${eventKeys(e).map(k=>choice(ctx,k,e[k],'event')).join('')}
      ${teacher(e)?trainingForm(ctx,e):''}
      ${isLoss(e,1)?`<label class="story-check"><input id="story-debt" type="checkbox" ${e.debt?'checked':''}>${t('Keep as a debt in the dossier instead of paying now','Registra il debito nel dossier e rinvia il pagamento')}</label>`:''}
      ${contactName}${note}
    </div>${benefit?'<p class="story-hint">'+esc(benefit)+'</p>':''}`;
  }
  const action=valid && filled<due ? button('fill-years',t('Roll missing years','Tira gli anni mancanti')) : '';
  return panel(ctx,t('Life events','Eventi di vita'),t('Record one event for each birthday after 16. Core book, pp. 36–39.','Segna un evento per ogni compleanno dopo i 16 anni. Manuale, pp. 36–39.'),action,body);
}

function life(ctx) {
  const {c,t,esc}=ctx,s=story(c),state=view(c);
  const buttons=sections.map(([key,en,it])=>
    `<button id="story-section-${key}" type="button" data-section="${key}" aria-pressed="${key===state.section}">${t(en,it)}</button>`).join('');
  const guide=state.section==='years'?timeline(ctx,s):profileForm(ctx,s,state.section);
  return `<div class="story-tabs" role="group" aria-label="${t('Lifepath sections','Sezioni del percorso di vita')}">${buttons}</div>
    ${guide}<details class="story-extra"><summary>${t('Additional backstory (optional)','Altri dettagli del passato (facoltativi)')}</summary>
    <label class="field"><span>${t('Notes for your referee','Note per l’arbitro')}</span><textarea rows="3" data-story-notes>${esc(s.notes || '')}</textarea></label></details>`;
}

function portrait(ctx) {
  const {c,t,lang,esc,portraitUrl}=ctx;
  const role=roles.find(r=>r.id===c.role);
  const preview=portraitUrl || (role?'./assets/'+role.id+'.webp':'');
  const caption=portraitUrl?t('Your portrait','Il tuo ritratto'):t('Role illustration','Illustrazione del ruolo');
  return `<section class="panel story-panel story-portrait"><figure>${preview?`<img src="${esc(preview)}" alt="${esc(caption)}">`:''}<figcaption>${caption}</figcaption></figure>
    <div><h3>${t('Dossier portrait','Ritratto del dossier')}</h3>
    <p>${t('Choose a JPG, PNG or WebP up to 8 MiB. The picture stays on this device and travels with your ZIP.','Scegli un JPG, PNG o WebP fino a 8 MiB. L’immagine resta sul dispositivo e viaggia con il tuo ZIP.')}</p>
    <label class="field"><span>${t('Choose an image','Scegli un’immagine')}</span><input id="story-upload" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"></label>
    ${portraitUrl?button('remove-portrait',t('Remove portrait','Rimuovi ritratto')):''}</div></section>
    <section class="panel story-panel"><div class="story-panel-head"><div><h3>${t('Portrait prompt for ChatGPT','Prompt per il ritratto con ChatGPT')}</h3>
    <p>${t('Copy the prompt into an image-generation chat, then upload the result above.','Copia il prompt in una chat per generare immagini, poi carica qui il ritratto.')}</p></div>
    ${button('copy',t('Copy prompt','Copia prompt'))}</div>
    ${c.portrait?'<p class="story-hint">'+t('Attach your reference photo yourself when you paste the prompt into ChatGPT.','Allega tu la foto di riferimento quando incolli il prompt in ChatGPT.')+'</p>':''}
    <label class="field"><span>${t('Prompt from your dossier','Prompt dal tuo dossier')}</span><textarea id="story-prompt" rows="8" readonly>${esc(portraitPrompt(c,lang))}</textarea></label></section>`;
}
export function renderStory(step,ctx) {
  if (step==='identity') return identity(ctx);
  if (step==='life') return life(ctx);
  if (step==='portrait') return portrait(ctx);
  return '';
}

async function getPortrait(file) {
  if (!file || file.size===0 || file.size > 8*1024*1024) throw Error('size');
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
  let type='';
  if ([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) type='image/png';
  if (bytes[0]===255 && bytes[1]===216 && bytes[2]===255) type='image/jpeg';
  if (String.fromCharCode(...bytes.slice(0,4))==='RIFF' && String.fromCharCode(...bytes.slice(8,12))==='WEBP') type='image/webp';
  if (!type) throw Error('type');
  const blob=file.slice(0,file.size,type);
  const url=URL.createObjectURL(blob);
  try {
    await new Promise((resolve,reject)=>{
      const pic=new Image();
      pic.onload=resolve;
      pic.onerror=reject;
      pic.src=url;
    });
  } finally { URL.revokeObjectURL(url); }
  return blob;
}

export function bindStory(step,context,root) {
  let ctx={...context};
  const {t}=ctx;
  function save(fields,redraw) {
    ctx={...ctx,c:{...ctx.c,...fields}};
    if (redraw) ctx.update(fields); else ctx.input(fields);
  }
  function changeStory(patch,redraw=true) { save({story:{...story(ctx.c),...patch}},redraw); }
  function changeEvent(fields,redraw=true) {
    const s=story(ctx.c), yr=view(ctx.c).year;
    changeStory({events:{...s.events,[yr]:{...list(s.events[yr]),...fields}}},redraw);
  }
  function rerender(focus) {
    root.innerHTML=renderStory(step,ctx);
    bindStory(step,ctx,root);
    root.querySelector('#'+focus)?.focus({preventScroll:true});
  }
  function listen(selector,event,callback) {
    root.querySelectorAll(selector).forEach(el=>el.addEventListener(event,()=>callback(el)));
  }
  listen('[data-personal]','input',el=>{
    const key=el.dataset.personal;
    const value=key==='age'?(el.value==='' || !Number.isSafeInteger(el.valueAsNumber)?null:el.valueAsNumber):el.value;
    save({[key]:value},false);
  });
  listen('[data-section]','click',el=>{
    view(ctx.c).section=el.dataset.section;
    rerender(el.id);
  });
  listen('[data-choice]','change',el=>{
    const {scope,choice:key,index}=el.dataset;
    const n=el.value?Number(el.value):0;
    const s=story(ctx.c);
    if (scope==='event') changeEvent({[key]:n});
    if (scope==='profile') {
      const p={...s.profile,[key]:n};
      if (key==='origin' && !languages(n).includes(p.language)) p.language=languages(n).length===1?languages(n)[0]:'';
      changeStory({profile:p});
    }
    if (scope==='sibling') changeStory({siblings:{...s.siblings,[index]:{...list(s.siblings[index]),[key]:n}}});
  });
  listen('[data-language]','change',el=>changeStory({profile:{...story(ctx.c).profile,language:el.value}}));
  listen('[data-sibling-name]','input',el=>{
    const sibs=story(ctx.c).siblings, i=el.dataset.siblingName;
    changeStory({siblings:{...sibs,[i]:{...list(sibs[i]),name:el.value}}},false);
  });
  listen('[data-training]','change',el=>changeEvent({training:el.value,subject:''}));
  listen('[data-event-text]','input',el=>changeEvent({[el.dataset.eventText]:el.value},false));
  listen('[data-story-notes]','input',el=>changeStory({notes:el.value},false));
  listen('#story-debt','change',el=>changeEvent({debt:el.checked}));
  listen('#story-year','change',el=>{
    const state=view(ctx.c);
    if (Number.isSafeInteger(el.valueAsNumber) && el.valueAsNumber>=17 && el.valueAsNumber<=ctx.c.age) state.year=el.valueAsNumber;
    rerender('story-year');
  });

  listen('#story-upload','change',async el=>{
    if (!el.files[0]) return;
    try {
      const portrait=await getPortrait(el.files[0]);
      if (root.contains(el) && root.isConnected) save({portrait},true);
    } catch {
      el.value='';
      if (root.contains(el) && root.isConnected) ctx.notice(t('Choose a readable JPG, PNG or WebP of up to 8 MiB.','Scegli un JPG, PNG o WebP leggibile fino a 8 MiB.'));
    }
  });

  listen('[data-story-action]','click',async el=>{
    const action=el.dataset.storyAction;
    const state=view(ctx.c);
    const s=story(ctx.c);
    if (action==='age') {
      const a=roll(6),b=roll(6);
      save({age:16+a+b},true);
      ctx.notice('2D6 + 16 = '+a+' + '+b+' + 16 = '+(16+a+b));
    } else if (action==='fill-section') {
      save({story:completeProfile(s,state.section)},true);
    } else if (action==='fill-year') {
      changeEvent(completeEvent(s.events[state.year]));
    } else if (action==='fill-years') {
      const events={...s.events};
      let changed=0;
      // The rule permits any age over 16. Work in bounded batches for long timelines.
      for(let year=17;year<=ctx.c.age && changed<50;year++) {
        const original=list(events[year]);
        if (validEvent(original)) continue;
        events[year]=completeEvent(original);
        changed++;
      }
      changeStory({events});
    } else if (action==='prev-year' || action==='next-year') {
      state.year+=action==='prev-year'?-1:1;
      rerender('story-year');
    } else if (action==='remove-portrait') {
      save({portrait:null},true);
    } else if (action==='copy') {
      const prompt=root.querySelector('#story-prompt');
      try {
        await navigator.clipboard.writeText(prompt.value);
        ctx.notice(t('Portrait prompt copied.','Prompt per il ritratto copiato.'));
      } catch {
        prompt.focus(); prompt.select();
        ctx.notice(t('Prompt selected. Use your device’s Copy action.','Prompt selezionato. Usa il comando Copia del dispositivo.'));
      }
    }
  });
}
