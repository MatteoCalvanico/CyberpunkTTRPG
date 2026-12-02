import { steps, esc, icon } from './ui.js';
import { roles, initialRules, renderRules, bindRules, ruleIssues, rulesSummary } from './rules.js';
import { initialStory, renderStory, bindStory, storyIssues, storySummary, storyEffects, advanceLife } from './story.js';
import { listCharacters, saveCharacter, deleteCharacter, packCharacter, unpackCharacter } from './archive.js';
import { validateImportedCharacter } from './import-validation.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const status = document.querySelector('#status');
const keys = steps.map(([key]) => key);
const ruleSteps = new Set(['stats','skills','gear']);
const storySteps = new Set(['identity','life','portrait']);
const roleOrder = ['solo','netrunner','rockerboy','techie','medtechie','media','cop','corporate','fixer','nomad'];
const roleFor = id => roles.find(item => item.id === id);
const stored = key => { try { return localStorage.getItem('sf.' + key); } catch { return null; } };
const remember = (key, value) => { try { localStorage.setItem('sf.' + key, value); } catch { /* IndexedDB is independent of preferences. */ } };
let lang = stored('language') === 'it' ? 'it' : 'en';
const t = (en,it) => lang === 'it' ? it : en;
const pair = values => values ? t(...values) : '';
const pad = num => String(num).padStart(2, '0');
let characters = new Map();
let c;
let view = 'builder';
let query = '';
let errors = [];
let timer;
let writes = Promise.resolve();
let saveState = 'local';
let urls = [];
let actionPending = false;
let mobileSteps = false;
const fresh = () => {
  const now = new Date().toISOString();
  return { ...initialRules(), ...initialStory(), id:crypto.randomUUID(), handle:'', role:'', step:'role', furthest:0, finished:false, createdAt:now, updatedAt:now };
};
const activeIndex = () => Math.max(0, keys.indexOf(c.step));
const titleFor = record => record.handle.trim() || t('Untitled character','Personaggio senza nome');
function urlFor(blob) {
  if (!(blob instanceof Blob)) return '';
  const url = URL.createObjectURL(blob);
  urls.push(url);
  return url;
}
function notice(msg) {
  status.textContent = msg;
  status.classList.add('visible');
  clearTimeout(timer);
  timer = setTimeout(() => status.classList.remove('visible'), 4500);
}
function errorText(error) {
  const messages = {
    invalid_archive:t('This ZIP is damaged or is not a Streetfolio dossier.','Lo ZIP è danneggiato o non è un dossier Streetfolio.'),
    invalid_character:t('The CSV contains invalid character data.','Il CSV contiene dati del personaggio non validi.'),
    invalid_portrait:t('The portrait is missing, damaged or in an unsupported format.','Il ritratto manca, è danneggiato o ha un formato non supportato.'),
    unsupported_version:t('This file uses a different dossier version.','Il file usa una versione diversa del dossier.'),
    archive_too_large:t('The size limit is 1 MiB for the CSV and 8 MiB for the portrait.','Il limite è di 1 MiB per il CSV e 8 MiB per il ritratto.'),
    storage_unavailable:t('Local saving failed. Export a ZIP to keep a copy.','Salvataggio locale non riuscito. Esporta uno ZIP per conservare una copia.')
  };
  return messages[error?.code] || t('Could not complete the operation.','Impossibile completare l’operazione.');
}
function stateLabel() {
  return ({local:t('Local workspace','Archivio locale'),saving:t('Saving…','Salvataggio…'),saved:t('Saved locally','Salvato in locale'),error:t('Save failed · export ZIP','Salvataggio fallito · esporta ZIP')})[saveState];
}
function paintSaveState() {
  const node = document.querySelector('#save-state');
  if (node) { node.textContent = stateLabel(); node.dataset.state = saveState; }
}
function redrawKeepingFocus() {
  const active = document.activeElement;
  const marker = active?.getAttributeNames?.().find(name=>name.startsWith('data-'));
  const selector = active?.id ? '#' + CSS.escape(active.id) : marker ?
    active.tagName + '[' + marker + '="' + CSS.escape(active.getAttribute(marker)) + '"]' :
    active?.name ? '[name="' + CSS.escape(active.name) + '"][value="' + CSS.escape(active.value) + '"]' : '';
  render();
  if (selector) app.querySelector(selector)?.focus({preventScroll:true});
}
function persist(fields, redraw) {
  if (!Object.keys(fields).length) {
    if (redraw) redrawKeepingFocus();
    return writes;
  }
  c = { ...c, ...fields, updatedAt:new Date().toISOString() };
  c.lifeEffects = storyEffects(c);
  const snapshot = c;
  if (snapshot.finished && !('finished' in fields) && Object.keys(fields).some(key => !['step','furthest'].includes(key))) {
    snapshot.finished = !allIssues(snapshot).length;
  }
  characters.set(c.id,c);
  remember('active',c.id);
  saveState = 'saving';
  errors = [];
  writes = writes.then(() => saveCharacter(snapshot)).then(() => {
    if (c === snapshot) { saveState='saved'; paintSaveState(); }
    return true;
  }).catch(err => {
    if (c === snapshot) { saveState='error'; paintSaveState(); notice(errorText(err)); }
    return false;
  });
  if (redraw) redrawKeepingFocus();
  else {
    paintSaveState();
    document.querySelector('#errors')?.replaceChildren();
  }
  return writes;
}
function issues(key, record=c) {
  if (key === 'role') return roleFor(record.role) ? [] : [t('Select a role to continue.','Seleziona un ruolo per continuare.')];
  if (ruleSteps.has(key)) return ruleIssues(key,record,lang);
  if (storySteps.has(key)) return storyIssues(key,record,lang);
  return [];
}
function allIssues(record=c) {
  return keys.flatMap(key => issues(key,record).map(text => ({key,text})));
}
function context() {
  return {c, lang, t, esc, update:fields => persist(fields,true), input:fields => persist(fields,false), portraitUrl:urlFor(c.portrait), notice};
}
function goTop() {
  document.getElementById('view-title')?.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:'instant'});
}
function newCharacter() {
  c=fresh(); saveState='local'; errors=[]; mobileSteps=false; remember('active',''); openView('builder'); 
}
function openView(next) {
  view=next; errors=[]; mobileSteps=false;
  if (location.hash !== '#' + next) history.pushState(null,'','#' + next);
  render(); goTop();
}
function edit(id) {
  if (!characters.has(id)) return;
  c=characters.get(id); saveState='saved'; remember('active',id); openView('builder');
}
function navigate(key) {
  if (!keys.includes(key)) return;
  mobileSteps=false;
  persist({step:key,furthest:Math.max(c.furthest,keys.indexOf(key))},true);
  goTop();
}
async function stepForward() {
  if (c.step === 'review') {
    const checks=allIssues();
    if (checks.length) {
      navigate(checks[0].key);
      errors=checks.filter(i => i.key===c.step).map(i => i.text);
      render(); revealErrors(); return;
    }
    const savedId=c.id;
    const saved=await persist({finished:true},false);
    if (saved && c.id===savedId && view==='builder' && c.step==='review') openView('archive');
    return;
  }
  if (c.step==='life') {
    const progress=advanceLife(c,lang);
    if (!progress.done) {
      errors=progress.issues; render();
      if (errors.length) revealErrors(); else goTop();
      return;
    }
  }
  errors=issues(c.step);
  if (errors.length) { render(); revealErrors(); return; }
  navigate(keys[activeIndex()+1]);
}
function revealErrors() {
  const el=document.querySelector('#errors');
  el?.focus(); el?.scrollIntoView({block:'center'});
}
function nav() {
  return `<header class="mast"><div class="mast-inner">
    <a class="wordmark" href="#builder" data-nav="builder" aria-label="Streetfolio"><img src="./assets/mark.svg" alt="" width="34" height="34"><span>STREETFOLIO</span></a>
    <nav class="tabs" aria-label="${t('Workspace','Area di lavoro')}">
    ${[['builder','layers',t('Builder','Creatore')],['archive','archive',t('My characters','I miei personaggi')]].map(([key,glyph,label])=>`<a href="#${key}" data-nav="${key}" ${view===key?'aria-current="page"':''}>${icon(glyph,17)}<span class="full-nav">${label}</span><span class="small-nav">${key==='builder'?t('Build','Crea'):t('Archive','Archivio')}</span></a>`).join('')}</nav>
    <div class="lang" aria-label="${t('Language','Lingua')}">${icon('globe',16)}${['en','it'].map(key=>`<button type="button" lang="${key}" data-lang="${key}" aria-label="${key==='en'?'English':'Italiano'}" aria-pressed="${lang===key}">${key.toUpperCase()}</button>`).join('')}</div>
  </div></header>`;
}
function hero() {
  const title=view==='builder'?t('Character builder','Crea personaggio'):t('My characters','I miei personaggi');
  return `<section class="hero"><div class="hero-img"></div><div class="hero-inner">
    <p class="eyebrow hero-label"><span></span>${t('For Cyberpunk 2020','Per Cyberpunk 2020')}</p><h1>${title}</h1>
    <div class="hero-sub">${icon('disk',15)}<span id="save-state" data-state="${saveState}">${view==='builder'?stateLabel():t('Local character archive','Archivio locale dei personaggi')}</span></div></div></section>`;
}
function sidebar() {
  const index=activeIndex();
  return `<aside class="stepbar ${mobileSteps?'expanded':''}">
    <div class="step-caption"><span class="eyebrow">${t('Creation steps','Fasi di creazione')}</span><span class="counter">${pad(index+1)} / ${pad(steps.length)}</span></div>
    <div class="progress-strips" aria-hidden="true">${steps.map((_,i)=>`<i class="${i<=index?'on':''}"></i>`).join('')}</div>
    <button class="mobile-index" aria-expanded="${mobileSteps}" data-action="toggleSteps">${t(steps[index][1],steps[index][2])}${icon('chevron',16)}</button>
    <ol class="step-list">${steps.map(([key,en,it],i)=>`<li><button type="button" class="step-link ${index===i?'current':''}" data-step="${key}" ${i>c.furthest?'disabled':''} ${index===i?'aria-current="step"':''}><span class="step-num">${i<index?icon('check',13):pad(i+1)}</span><span>${t(en,it)}</span>${index===i?icon('chevron',13):''}</button></li>`).join('')}</ol>
    <button class="aside-export" data-action="export">${icon('download',16)} ${t('Export dossier','Esporta dossier')}</button>
  </aside>`;
}
function roleCards() {
  return `<fieldset class="role-grid"><legend class="sr">${t('Select your role','Seleziona il ruolo')}</legend>${roleOrder.map(id=>{
    const role=roleFor(id);
    if (!role) return '';
    return `<label class="role-card ${c.role===id?'selected':''}"><input type="radio" name="role" value="${id}" ${c.role===id?'checked':''}>
      <div class="role-img"><img src="./assets/${id}.webp" alt="" ${roleOrder.indexOf(id)>2?'loading="lazy"':''}><span class="choice-dot" aria-hidden="true">${c.role===id?icon('check',13):''}</span></div>
      <div class="card-text"><h3>${esc(pair(role.name))}</h3><p>${esc(pair(role.desc))}</p><div class="role-special">${icon('bolt',13)}${esc(pair(role.special))}</div></div></label>`;
  }).join('')}</fieldset>`;
}
function pairs(rows) {
  return `<dl class="summary-list">${rows.map(([key,val])=>`<div><dt>${esc(key)}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl>`;
}
function review(ctx) {
  const role=roleFor(c.role);
  return `<div class="sheet-banner">${ctx.portraitUrl || role?`<img alt="" src="${ctx.portraitUrl || './assets/'+role.id+'.webp'}">`:''}<div><small class="eyebrow">${t('Character dossier','Dossier personaggio')}</small><h3>${esc(titleFor(c))}</h3><p>${esc(pair(role?.name))} · ${esc(pair(role?.special))}</p></div></div>
    <h3 class="section-title">${t('Character sheet','Scheda personaggio')}</h3>${pairs(rulesSummary(c,lang))}
    <h3 class="section-title">${t('Personal history','Storia personale')}</h3>${pairs(storySummary(c,lang))}
    <button class="button secondary" data-action="export">${icon('download',16)} ${t('Export ZIP','Esporta ZIP')}</button>`;
}
function builder(ctx) {
  const step=steps[activeIndex()], index=activeIndex();
  const body=c.step==='role'?roleCards():c.step==='review'?review(ctx):ruleSteps.has(c.step)?renderRules(c.step,ctx):renderStory(c.step,ctx);
  return `<div class="workspace">${sidebar()}<main id="main">
    <div class="section-head"><div class="section-kicker"><span class="tag">${t('Step','Fase')} ${pad(index+1)}</span><span class="kicker-line"></span></div>
    <h2 tabindex="-1" id="view-title">${t(step[3],step[4])}</h2><p>${t(step[5],step[6])}</p></div>
    <div id="errors" tabindex="-1">${errors.length?`<div role="alert" class="error-list"><strong>${t('Check this step','Controlla questa fase')}</strong><ul>${errors.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>`:''}</div>
    <div id="step-body">${body}</div>
    <div class="wizard-controls">${index>0?`<button class="button secondary" data-step="${keys[index-1]}">${t('Back','Indietro')}</button>`:`<span class="selection-note">${c.role?esc(pair(roleFor(c.role)?.name)):t('Choose one role','Scegli un ruolo')}</span>`}
    <button class="button primary" data-action="next">${c.step==='review'?t('Save to archive','Salva in archivio'):t('Continue','Continua')}</button></div>
    </main></div>`;
}
function archiveCards() {
  const ordered=[...characters.values()].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  const result=ordered.filter(record => (titleFor(record)+' '+pair(roleFor(record.role)?.name)).toLocaleLowerCase(lang).includes(query.trim().toLocaleLowerCase(lang)));
  if (!ordered.length) return `<div class="empty-state">${icon('folder',36)}<h3>${t('Your archive is empty','Il tuo archivio è vuoto')}</h3><p>${t('Create a character or import a Streetfolio ZIP from another device.','Crea un personaggio o importa uno ZIP Streetfolio da un altro dispositivo.')}</p></div>`;
  if (!result.length) return `<p class="empty-state">${t('No matching dossiers.','Nessun dossier corrispondente.')}</p>`;
  return result.map(record=>{
    const role=roleFor(record.role), img=urlFor(record.portrait) || (role?'./assets/'+role.id+'.webp':'');
    const date=new Intl.DateTimeFormat(lang,{day:'numeric',month:'short',year:'numeric'}).format(new Date(record.updatedAt));
    return `<article class="archive-card"><div class="archive-pic">${img?`<img src="${img}" alt="">`:icon('file',28)}</div><div class="archive-info"><span class="tag">${record.finished?t('Complete','Completo'):t('Draft','Bozza')}</span>
    <h3><button data-edit="${esc(record.id)}">${esc(titleFor(record))}</button></h3><p>${esc(pair(role?.name) || t('Role pending','Ruolo da scegliere'))} <span>·</span> ${esc(date)}</p></div>
    <div class="archive-tools"><button class="button secondary" data-edit="${esc(record.id)}">${t('Open','Apri')}</button>
    <button class="icon-btn" data-export="${esc(record.id)}" aria-label="${t('Export ZIP','Esporta ZIP')}">${icon('download')}</button><button class="icon-btn" data-delete="${esc(record.id)}" aria-label="${t('Delete character','Elimina personaggio')}">${icon('trash')}</button></div></article>`;
  }).join('');
}
function archiveView() {
  return `<main class="library" id="main"><div class="archive-heading"><div class="section-head"><div class="section-kicker"><span class="tag">${characters.size} ${characters.size===1?t('dossier','dossier'):t('dossiers','dossier')}</span></div><h2 tabindex="-1" id="view-title">${t('Character archive','Archivio personaggi')}</h2></div>
    <div class="archive-actions"><button class="button secondary" data-action="import">${icon('upload',16)}${t('Import ZIP','Importa ZIP')}</button><button class="button primary" data-action="new">${icon('plus',16)}${t('New character','Nuovo personaggio')}</button></div></div>
    ${characters.size?`<label class="search">${icon('search')}<input id="query" type="search" aria-label="${t('Search characters','Cerca personaggi')}" placeholder="${t('Search by name or role','Cerca per nome o ruolo')}" value="${esc(query)}"></label>`:''}
    <div id="records">${archiveCards()}</div></main>`;
}
function render() {
  urls.forEach(url=>URL.revokeObjectURL(url)); urls=[];
  document.documentElement.lang=lang;
  document.title='Streetfolio · '+(view==='builder'?t('Character builder','Crea personaggio'):t('My characters','I miei personaggi'));
  const ctx=view==='builder'?context():null;
  app.innerHTML=`<a class="skip" href="#main">${t('Skip to content','Vai al contenuto')}</a>${nav()}${hero()}${view==='builder'?builder(ctx):archiveView()}
    <footer class="footer"><strong>STREETFOLIO</strong><span> / </span>${t('Unofficial game aid for Cyberpunk 2020','Strumento non ufficiale per Cyberpunk 2020')}<button data-action="credits">${t('Credits & sources','Crediti e fonti')}</button></footer>
    <input id="import-file" type="file" accept=".zip,application/zip" hidden>`;
  if (view==='builder') {
    const root=app.querySelector('#step-body');
    if (ruleSteps.has(c.step)) bindRules(c.step,ctx,root);
    if (storySteps.has(c.step)) bindStory(c.step,ctx,root);
  }
  app.querySelector('#import-file').addEventListener('change',ev=>importFile(ev.target.files[0]));
}
function modal(title,content,actions) {
  dialog.innerHTML=`<h2>${esc(title)}</h2>${content}<div class="dialog-actions">${actions}</div>`;
  dialog.showModal();
}
function credits() {
  modal(t('Credits & sources','Crediti e fonti'),`<p>${t('Creation rules follow the English core rulebook, second edition, version 2.01. The illustrations were created for Streetfolio.','Le regole seguono il manuale base inglese, seconda edizione, versione 2.01. Le illustrazioni sono state create per Streetfolio.')}</p><p><a href="https://rtalsoriangames.com/homebrew-content-policy/" target="_blank" rel="noopener noreferrer">R. Talsorian Games · Homebrew Content Policy</a></p><p lang="en" class="legal">Streetfolio is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees.</p>`,
    `<button class="button primary" data-close>${t('Close','Chiudi')}</button>`);
}
async function download(record) {
  if (!record) return;
  try {
    const blob=await packCharacter(record);
    const url=URL.createObjectURL(blob), link=document.createElement('a');
    link.href=url;
    link.download=(record.handle.trim().replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,75) || 'streetfolio')+'.zip';
    document.body.append(link); link.click(); link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  } catch(err) { notice(errorText(err)); }
}
async function importFile(file) {
  if (!file || actionPending) return;
  actionPending=true;
  try {
    const data=await unpackCharacter(file);
    validateImportedCharacter(data);
    const record={...fresh(), ...data, id:crypto.randomUUID(), updatedAt:new Date().toISOString()};
    record.lifeEffects=storyEffects(record);
    if (record.finished && allIssues(record).length) record.finished=false;
    await writes; await saveCharacter(record);
    characters.set(record.id,record);
    query=''; openView('archive'); notice(t('Dossier imported as a new character.','Dossier importato come nuovo personaggio.'));
  } catch(err) { notice(errorText(err)); }
  finally { actionPending=false; }
}
function confirmDelete(id) {
  const record=characters.get(id);
  if (!record) return;
  modal(t('Delete character?','Eliminare il personaggio?'),`<p>${esc(titleFor(record))} — ${t('This removes the local copy. Any exported ZIP stays available.','Verrà eliminata la copia locale. Gli ZIP già esportati restano disponibili.')}</p>`,
    `<button class="button secondary" data-close>${t('Cancel','Annulla')}</button><button class="button danger" data-confirm-delete="${esc(id)}">${t('Delete','Elimina')}</button>`);
}
dialog.addEventListener('click',async ev=>{
  if (ev.target.closest('[data-close]')) dialog.close();
  const button=ev.target.closest('[data-confirm-delete]');
  if (!button || actionPending) return;
  actionPending=true; button.disabled=true;
  const id=button.dataset.confirmDelete;
  try {
    await writes; await deleteCharacter(id); characters.delete(id);
    if (c.id===id) { c=fresh(); remember('active',''); saveState='local'; }
    dialog.close(); render(); notice(t('Character deleted.','Personaggio eliminato.'));
  } catch(err) { dialog.close(); notice(errorText(err)); }
  finally { actionPending=false; }
});
app.addEventListener('input',ev=>{
  if (ev.target.id==='query') {
    query=ev.target.value;
    urls.forEach(url=>URL.revokeObjectURL(url)); urls=[];
    document.querySelector('#records').innerHTML=archiveCards();
  }
});
app.addEventListener('change',ev=>{
  if (ev.target.matches('input[name="role"]')) persist({role:ev.target.value},true);
});
app.addEventListener('click',ev=>{
  const el=ev.target.closest('button,a');
  if (!el || el.disabled) return;
  const d=el.dataset;
  if (d.nav) { ev.preventDefault(); openView(d.nav); return; }
  if (d.lang) { lang=d.lang; remember('language',lang); errors=[]; render(); return; }
  if (d.step) { navigate(d.step); return; }
  if (d.edit) { edit(d.edit); return; }
  if (d.delete) { confirmDelete(d.delete); return; }
  if (d.export) { download(characters.get(d.export)); return; }
  switch(d.action) {
    case 'toggleSteps': mobileSteps=!mobileSteps; render(); app.querySelector('.mobile-index')?.focus(); break;
    case 'next': stepForward(); break;
    case 'new': newCharacter(); break;
    case 'import': app.querySelector('#import-file').click(); break;
    case 'export': download(c); break;
    case 'credits': credits(); break;
  }
});
window.addEventListener('popstate',()=>{
  view=location.hash==='#archive'?'archive':'builder';
  errors=[]; render();
});
async function start() {
  let loadError;
  try {
    const records=await listCharacters();
    characters=new Map(records.map(record=>[record.id,record]));
  } catch(err) { loadError=err; }
  c=characters.get(stored('active')) || fresh();
  saveState=loadError?'error':characters.has(c.id)?'saved':'local';
  view=location.hash==='#archive' || (!location.hash && characters.size && !characters.has(c.id))?'archive':'builder';
  render();
  if (loadError) notice(errorText(loadError));
}
start();
