export const steps = [
  ['role', 'Role', 'Ruolo', 'Choose your role', 'Scegli il tuo ruolo', 'Your role determines your special ability and career skills.', 'Il ruolo determina la tua abilità speciale e le abilità di carriera.'],
  ['identity', 'Identity', 'Identità', 'Build your identity', 'Definisci la tua identità', 'Give your character a street name and describe how people recognize them.', 'Scegli un nome di strada e descrivi come ti riconoscono gli altri.'],
  ['stats', 'Statistics', 'Caratteristiche', 'Set your statistics', 'Assegna le caratteristiche', 'Use the generation method agreed with your referee.', 'Usa il metodo di generazione concordato con l’arbitro.'],
  ['life', 'Lifepath', 'Percorso di vita', 'Trace your lifepath', 'Ricostruisci il tuo passato', 'Build the history, connections and turning points that brought you here.', 'Ricostruisci la storia, i legami e le scelte che ti hanno portato qui.'],
  ['skills', 'Skills', 'Abilità', 'Assign your skills', 'Distribuisci le abilità', 'Allocate your career points and pick-up points in their separate pools.', 'Distribuisci separatamente i punti di carriera e quelli delle abilità personali.'],
  ['gear', 'Gear & cyberware', 'Dotazione e impianti', 'Outfit your character', 'Prepara la dotazione', 'Work out your starting funds, then buy equipment and implants.', 'Calcola i fondi iniziali, poi acquista equipaggiamento e impianti.'],
  ['portrait', 'Portrait', 'Ritratto', 'Create your portrait', 'Crea il tuo ritratto', 'Add a picture or copy a prompt based on your dossier.', 'Aggiungi una foto o copia un prompt basato sul tuo dossier.'],
  ['review', 'Review', 'Riepilogo', 'Review your dossier', 'Rivedi il tuo dossier', 'Check the finished sheet and take a portable copy to your table.', 'Controlla la scheda e portane una copia al tavolo.']
];

const glyphs = {
  book: '<path d="M3 5c4-1 6-1 9 1 3-2 6-2 9-1v14c-4-1-6-1-9 1-3-2-6-2-9-1zM12 6v14"/>',
  archive: '<path d="M3 5h18v5H3zM5 10v10h14V10M10 13h4"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zM4 12l8 5 8-5M4 16l8 5 8-5"/>',
  check: '<path d="m5 12 4 4 10-10"/>', plus: '<path d="M12 4v16M4 12h16"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  disk: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 13h18m-5 3h2"/>',
  folder: '<path d="M3 6h7l2 3h9v11H3z"/>', chevron: '<path d="m9 6 6 6-6 6"/>',
  bolt: '<path d="m14 2-9 12h6l-1 8 9-13h-6z"/>',
  pen: '<path d="m5 16 11-11 3 3L8 19l-4 1zM14 7l3 3"/>',
  trash: '<path d="M4 7h16M8 7V4h8v3M6 7l1 14h10l1-14M10 10v7m4-7v7"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  file: '<path d="M5 3h9l5 5v13H5zM14 3v5h5M8 13h8m-8 4h6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="1"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'
};
export const icon = (name, size=18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name] || ''}</svg>`;
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
