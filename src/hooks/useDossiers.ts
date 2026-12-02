import { useEffect, useRef, useState } from 'react';
import {
  listCharacters,
  saveCharacter,
  deleteCharacter,
  readCharacter,
  isSaveConflict,
  packCharacter,
  unpackCharacter,
} from '../archive.ts';
import { createDossier, revise, nextTimestamp } from '../model/character.ts';
import { collectionOf } from '../model/library.ts';
import type { Character, Lang } from '../model/types.ts';

export type SaveState = 'local' | 'saving' | 'saved' | 'error' | 'conflict';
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
    /* Optional preference. */
  }
}

export function useDossiers(lang: Lang) {
  const [records, setRecords] = useState(new Map<string, Character>());
  const library = useRef(records);
  const [active, setActive] = useState<Character | null>(null);
  const current = useRef<Character | null>(null);
  const [states, setStates] = useState(new Map<string, SaveState>());
  const [loadError, setLoadError] = useState(false);
  const queue = useRef(Promise.resolve());
  const pendingWrites = useRef(0);
  const failed = useRef(new Set<string>());
  const versions = useRef(new Map<string, string>());
  const conflicts = useRef(new Map<string, unknown>());
  const deleting = useRef(new Set<string>());

  useEffect(() => {
    function warnWhileSaving(event: BeforeUnloadEvent) {
      if (pendingWrites.current || failed.current.size) {
        event.preventDefault();
        event.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', warnWhileSaving);
    return () => window.removeEventListener('beforeunload', warnWhileSaving);
  }, []);

  function select(draft: Character) {
    current.current = draft;
    setActive(draft);
  }
  function put(record: Character) {
    const map = new Map(library.current).set(record.id, record);
    library.current = map;
    setRecords(map);
    if (current.current?.id === record.id) select(record);
  }
  function state(id: string, value: SaveState) {
    setStates((previous) => new Map(previous).set(id, value));
  }
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const rows = await listCharacters();
        if (!live) return;
        const map = new Map(rows.map((row) => [row.id, row]));
        versions.current = new Map(rows.map((row) => [row.id, row.updatedAt ?? '']));
        const saved = map.get(preference('active') ?? '');
        library.current = map;
        setRecords(map);
        select(saved && collectionOf(saved) === 'drafts' ? saved : createDossier());
      } catch {
        if (live) {
          setLoadError(true);
          select(createDossier());
        }
      }
    }
    void load();
    return () => {
      live = false;
    };
  }, []);

  function enqueue<T>(task: () => Promise<T>) {
    pendingWrites.current++;
    const result = queue.current.then(task).finally(() => {
      pendingWrites.current--;
    });
    queue.current = result.then(
      () => {},
      () => {},
    );
    return result;
  }

  async function guardedWrite(id: string, operation: (version: string | null) => Promise<void>) {
    if (conflicts.current.has(id)) throw conflicts.current.get(id);
    try {
      await operation(versions.current.get(id) ?? null);
    } catch (error) {
      if (isSaveConflict(error)) {
        conflicts.current.set(id, error);
        failed.current.add(id);
        state(id, 'conflict');
      }
      throw error;
    }
  }
  function write(snapshot: Character) {
    return enqueue(() =>
      guardedWrite(snapshot.id, async (version) => {
        await saveCharacter(snapshot, version);
        versions.current.set(snapshot.id, snapshot.updatedAt);
      }),
    );
  }
  async function persist(snapshot: Character) {
    if (deleting.current.has(snapshot.id)) return false;
    put(snapshot);
    // Keep edits exportable, but only an explicit reload can resume writes.
    if (conflicts.current.has(snapshot.id)) return false;
    state(snapshot.id, 'saving');
    try {
      await write(snapshot);
      if (library.current.get(snapshot.id) === snapshot) {
        failed.current.delete(snapshot.id);
        state(snapshot.id, 'saved');
      }
      return true;
    } catch {
      if (library.current.get(snapshot.id) === snapshot && !conflicts.current.has(snapshot.id)) {
        failed.current.add(snapshot.id);
        state(snapshot.id, 'error');
      }
      return false;
    }
  }
  function update(fields: Partial<Character>) {
    const draft = current.current;
    if (!draft || collectionOf(draft) !== 'drafts') return Promise.resolve(false);
    remember('active', draft.id);
    const snapshot = revise(draft, fields, lang);
    return persist(snapshot).then((ok) => {
      if (!ok && fields.finished && library.current.get(draft.id) === snapshot)
        put({ ...snapshot, finished: false });
      return ok;
    });
  }
  function updatePlay(id: string, fields: Pick<Partial<Character>, 'session' | 'advancement'>) {
    const record = library.current.get(id);
    if (!record || collectionOf(record) !== 'roster') return Promise.resolve(false);
    const snapshot = { ...record, updatedAt: nextTimestamp(record.updatedAt) };
    if (fields.session !== undefined) snapshot.session = fields.session;
    if (fields.advancement !== undefined) snapshot.advancement = fields.advancement;
    return persist(snapshot);
  }
  async function retire(id: string, retiring: boolean) {
    const record = library.current.get(id);
    if (
      !record ||
      conflicts.current.has(id) ||
      collectionOf(record) !== (retiring ? 'roster' : 'archive')
    )
      return false;
    const time = nextTimestamp(record.updatedAt);
    const snapshot = { ...record, retiredAt: retiring ? time : null, updatedAt: time };
    const previousState = states.get(id) ?? 'saved';
    const ok = await persist(snapshot);
    if (!ok && library.current.get(id) === snapshot) {
      put(record);
      if (conflicts.current.has(id)) return false;
      // The collection transition failed. Keep the previous in-memory edits and allow retry.
      if (previousState === 'saved') failed.current.delete(id);
      state(id, previousState === 'saved' ? 'saved' : 'error');
    }
    return ok;
  }
  function create() {
    remember('active', '');
    select(createDossier());
  }
  function open(record: Character) {
    if (collectionOf(record) !== 'drafts') return;
    remember('active', record.id);
    select(record);
  }
  async function importDossier(file: Blob) {
    const { validateImportedCharacter } = await import('../import-validation.ts');
    const raw = validateImportedCharacter(await unpackCharacter(file));
    const record = revise({ ...createDossier(), ...raw }, { id: crypto.randomUUID() }, lang);
    if (!record.finished) delete record.retiredAt;
    await write(record);
    put(record);
    return record;
  }
  function removeLocal(id: string) {
    const next = new Map(library.current);
    next.delete(id);
    library.current = next;
    setRecords(next);
    failed.current.delete(id);
    setStates((previous) => {
      const clean = new Map(previous);
      clean.delete(id);
      return clean;
    });
    if (current.current?.id === id) create();
  }
  async function remove(id: string) {
    if (deleting.current.has(id)) return;
    deleting.current.add(id);
    try {
      await enqueue(() =>
        guardedWrite(id, async (version) => {
          await deleteCharacter(id, version);
          versions.current.delete(id);
          removeLocal(id);
        }),
      );
    } finally {
      deleting.current.delete(id);
    }
  }
  function reload(id: string) {
    return enqueue(async () => {
      const saved = await readCharacter(id);
      if (saved) {
        versions.current.set(id, saved.updatedAt ?? '');
        put(saved);
        state(id, 'saved');
        if (current.current?.id === id && collectionOf(saved) !== 'drafts') create();
      } else {
        versions.current.delete(id);
        removeLocal(id);
      }
      conflicts.current.delete(id);
      failed.current.delete(id);
      return saved;
    });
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
  function saveState(id: string): SaveState {
    return states.get(id) ?? (loadError ? 'error' : records.has(id) ? 'saved' : 'local');
  }
  return {
    active,
    records,
    saveState,
    conflictedIds: [...conflicts.current.keys()],
    hasConflict: (id: string) => conflicts.current.has(id),
    reload,
    update,
    updatePlay,
    retire,
    create,
    open,
    remove,
    download,
    importDossier,
  };
}
