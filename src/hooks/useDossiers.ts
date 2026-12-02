import type { Character, Lang } from '../model/types.ts';
export type SaveState = 'local' | 'saving' | 'saved' | 'error';
import { useEffect, useRef, useState } from 'react';
import {
  listCharacters,
  saveCharacter,
  deleteCharacter,
  packCharacter,
  unpackCharacter,
} from '../archive.ts';
import { validateImportedCharacter } from '../import-validation.ts';
import { createDossier, revise, firstIssue } from '../model/character.ts';

export function preference(key: string) {
  try {
    return localStorage.getItem('sf.' + key);
  } catch {
    return null;
  }
}
export function remember(key: string, value: string) {
  try {
    localStorage.setItem('sf.' + key, value);
  } catch {
    /* Preferences are optional. */
  }
}

export function useDossiers(lang: Lang) {
  const [records, setRecords] = useState(new Map<string, Character>());
  const [active, setActive] = useState<Character | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('local');
  const current = useRef<Character | null>(null);
  const queue = useRef(Promise.resolve());
  const pendingWrites = useRef(0);
  useEffect(() => {
    function warnWhileSaving(event: BeforeUnloadEvent) {
      if (pendingWrites.current > 0) {
        event.preventDefault();
        event.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', warnWhileSaving);
    return () => window.removeEventListener('beforeunload', warnWhileSaving);
  }, []);
  function select(record: Character, status: SaveState) {
    current.current = record;
    setActive(record);
    setSaveState(status);
  }
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const rows = await listCharacters();
        if (!live) return;
        const map = new Map(rows.map((row) => [row.id, row]));
        const selected = map.get(preference('active') ?? '');
        setRecords(map);
        select(selected || createDossier(), selected ? 'saved' : 'local');
      } catch {
        if (live) select(createDossier(), 'error');
      }
    }
    load();
    return () => {
      live = false;
    };
  }, []);
  function enqueue(task: () => Promise<void>) {
    pendingWrites.current++;
    const result = queue.current.then(task).finally(() => {
      pendingWrites.current--;
    });
    queue.current = result.catch(() => {});
    return result;
  }
  function put(record: Character) {
    setRecords((previous) => new Map(previous).set(record.id, record));
  }
  function update(fields: Partial<Character>) {
    if (!current.current) return Promise.resolve(false);
    const snapshot = revise(current.current, fields, lang);
    select(snapshot, 'saving');
    remember('active', snapshot.id);
    put(snapshot);
    return enqueue(() => saveCharacter(snapshot)).then(
      () => {
        if (current.current === snapshot) setSaveState('saved');
        return true;
      },
      () => {
        if (current.current === snapshot) setSaveState('error');
        return false;
      },
    );
  }
  function create() {
    remember('active', '');
    select(createDossier(), 'local');
  }
  function open(record: Character) {
    remember('active', record.id);
    select(record, 'saved');
  }
  async function importDossier(file: Blob) {
    const raw = validateImportedCharacter(await unpackCharacter(file));
    const record = revise({ ...createDossier(), ...raw }, { id: crypto.randomUUID() }, lang);
    if (record.finished && firstIssue(record, lang)) record.finished = false;
    await enqueue(() => saveCharacter(record));
    put(record);
    return record;
  }
  async function remove(id: string) {
    await enqueue(() => deleteCharacter(id));
    setRecords((previous) => {
      const next = new Map(previous);
      next.delete(id);
      return next;
    });
    if (current.current?.id === id) create();
  }
  async function download(record: Character) {
    const blob = await packCharacter(record);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download =
      (record.handle
        .trim()
        .replace(/[^\p{L}\p{N} _-]/gu, '')
        .trim()
        .slice(0, 75) || 'dossier') + '.zip';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return { active, records, saveState, update, create, open, remove, download, importDossier };
}
