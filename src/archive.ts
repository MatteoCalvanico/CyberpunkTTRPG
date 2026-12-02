import { isRecord, type Character } from './model/types.ts';
import { makeZip, readZip, type ZipMember } from './zip.ts';

type Metadata = Pick<
  Character,
  'id' | 'handle' | 'role' | 'step' | 'createdAt' | 'updatedAt' | 'finished'
> &
  Partial<Pick<Character, 'furthest'>>;
export type TransferDossier = Metadata & { portrait?: Blob | null };
type DecodedFields = Metadata & Record<string, unknown>;
const VERSION = '1';
const CSV = 'character.csv';
const HEADER = ['format_version', 'field', 'type', 'value'];
const MAX_CSV = 1024 * 1024;
export const MAX_PORTRAIT = 8 * 1024 * 1024;
const MAX_ARCHIVE = MAX_CSV + MAX_PORTRAIT + 65536;
const images = new Map([
  ['image/jpeg', 'portrait.jpg'],
  ['image/png', 'portrait.png'],
  ['image/webp', 'portrait.webp'],
]);
const memberSizes = new Map([
  [CSV, MAX_CSV],
  ...Array.from(images.values(), (name) => [name, MAX_PORTRAIT] as const),
]);
const steps = ['role', 'identity', 'stats', 'life', 'skills', 'gear', 'portrait', 'review'];
const decoder = new TextDecoder('utf-8', { fatal: true });
const encoder = new TextEncoder();
const unsafeKeys = new Set(['__proto__', 'prototype', 'constructor']);
const fieldName = /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/;
const isoDate = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
export const isDossierDate = (date: unknown): date is string =>
  typeof date === 'string' && isoDate.test(date) && Number.isFinite(Date.parse(date));
const hasFormulaPrefix = /^(?:[\s\uFEFF]*[=+@-]|['\t\r\n])/u;

class ArchiveError extends Error {
  readonly code: string;
  constructor(code: string, cause?: unknown) {
    super(code, { cause });
    this.code = code;
  }
}

function requireField(condition: unknown, code = 'invalid_character'): asserts condition {
  if (!condition) throw new ArchiveError(code);
}

function checkValue(value: unknown, depth = 0) {
  requireField(depth <= 12);
  if (value === null || typeof value === 'boolean') return;
  if (typeof value === 'number') return requireField(Number.isFinite(value));
  if (typeof value === 'string') return requireField(value.length <= MAX_CSV);
  requireField(Array.isArray(value) || isRecord(value));
  for (const [key, child] of Object.entries(value)) {
    requireField(key.length <= MAX_CSV && !unsafeKeys.has(key));
    checkValue(child, depth + 1);
  }
}

function checkCharacter(data: unknown): asserts data is DecodedFields {
  requireField(isRecord(data));
  checkValue(data);
  const names = Object.keys(data);
  requireField(names.length <= 1022 && names.every((name) => fieldName.test(name)));
  requireField(typeof data.id === 'string' && data.id.length > 0 && data.id.length <= 150);
  requireField(typeof data.handle === 'string' && data.handle.length <= 512);
  requireField(typeof data.role === 'string' && data.role.length <= 64);
  requireField(data.lang === undefined || data.lang === 'it' || data.lang === 'en');
  requireField(isDossierDate(data.createdAt) && isDossierDate(data.updatedAt));
  requireField(
    typeof data.step === 'string' &&
      steps.includes(data.step) &&
      typeof data.finished === 'boolean',
  );
  requireField(
    data.furthest === undefined ||
      (typeof data.furthest === 'number' &&
        Number.isInteger(data.furthest) &&
        data.furthest >= 0 &&
        data.furthest < steps.length),
  );
}

function portraitFileName(portrait: Blob) {
  requireField(portrait instanceof Blob, 'invalid_portrait');
  const name = images.get(portrait.type);
  requireField(name, 'invalid_portrait');
  requireField(portrait.size <= MAX_PORTRAIT, 'archive_too_large');
  return name;
}

function checkPortraitHeader(bytes: Uint8Array, type: string) {
  let valid = false;
  if (type === 'image/png')
    valid = [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n);
  if (type === 'image/jpeg') valid = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === 'image/webp') {
    valid =
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  }
  requireField(valid, 'invalid_portrait');
}

function quote(cell: string) {
  return '"' + cell.replaceAll('"', '""') + '"';
}

function encodeSheet(data: object, portraitName: string) {
  const rows = [HEADER];
  for (const [key, value] of Object.entries(data).sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    const type = value === null || typeof value === 'object' ? 'json' : typeof value;
    let cell = type === 'json' ? JSON.stringify(value) : String(value);
    // Escape formula-like free text for spreadsheet readers. Leading apostrophes
    // are escaped as well, so the import can recover the exact original text.
    if (type === 'string' && hasFormulaPrefix.test(cell)) cell = "'" + cell;
    rows.push([VERSION, key, type, cell]);
  }
  rows.push([VERSION, 'portrait', 'file', portraitName]);
  const bytes = encoder.encode(
    '\uFEFF' + rows.map((row) => row.map(quote).join(',')).join('\r\n') + '\r\n',
  );
  requireField(bytes.length <= MAX_CSV, 'archive_too_large');
  return bytes;
}

// Four fixed columns; quoted fields can span lines and contain doubled quotes.
function parseSheet(text: string) {
  const rows = [];
  let i = 0;
  while (i < text.length) {
    requireField(rows.length <= 1024);
    const row = [];
    while (true) {
      requireField(row.length < HEADER.length);
      let value = '';
      if (text[i] === '"') {
        i++;
        while (true) {
          const close = text.indexOf('"', i);
          requireField(close >= 0);
          value += text.slice(i, close);
          i = close + 1;
          if (text[i] !== '"') break;
          value += '"';
          i++;
        }
      } else {
        const start = i;
        while (i < text.length && ![',', '\r', '\n'].includes(text[i])) {
          requireField(text[i++] !== '"');
        }
        value = text.slice(start, i);
      }
      row.push(value);
      if (text[i] !== ',') break;
      i++;
    }
    requireField(row.length === HEADER.length);
    rows.push(row);
    if (i === text.length) break;
    if (text[i] === '\r') i++;
    else requireField(text[i] === '\n');
    if (text[i] === '\n') i++;
  }
  return rows;
}

function decodeSheet(bytes: Uint8Array<ArrayBuffer>) {
  const [header, ...rows] = parseSheet(decoder.decode(bytes));
  requireField(header?.every((name, i) => name === HEADER[i]));
  const fields = new Map<string, unknown>();
  for (const [version, name, type, cell] of rows) {
    requireField(version === VERSION, 'unsupported_version');
    requireField(fieldName.test(name) && !unsafeKeys.has(name) && !fields.has(name));
    let value: unknown = cell;
    if (name === 'portrait') {
      requireField(type === 'file');
    } else if (type === 'string') {
      if (cell.startsWith("'") && hasFormulaPrefix.test(cell.slice(1))) value = cell.slice(1);
    } else {
      requireField(['json', 'number', 'boolean'].includes(type));
      try {
        value = JSON.parse(cell);
      } catch (cause) {
        throw new ArchiveError('invalid_character', cause);
      }
      requireField(type === 'json' ? typeof value === 'object' : typeof value === type);
    }
    fields.set(name, value);
  }
  requireField(fields.has('portrait'));
  const portraitName = fields.get('portrait');
  requireField(typeof portraitName === 'string', 'invalid_portrait');
  fields.delete('portrait');
  const data = Object.fromEntries(fields);
  checkCharacter(data);
  return { data, portraitName };
}

export async function packCharacter<T extends TransferDossier>(character: T) {
  const { portrait, ...data } = character;
  checkCharacter(data);
  const files: ZipMember[] = [];
  let portraitName = '';
  if (portrait != null) {
    portraitName = portraitFileName(portrait);
    const bytes = new Uint8Array(await portrait.arrayBuffer());
    checkPortraitHeader(bytes, portrait.type);
    files.push([portraitName, bytes]);
  }
  const csv = encodeSheet(data, portraitName);
  return makeZip([[CSV, csv], ...files]);
}

export async function unpackCharacter(file: Blob) {
  requireField(file instanceof Blob, 'invalid_archive');
  requireField(file.size <= MAX_ARCHIVE, 'archive_too_large');
  try {
    const files = await readZip(new Uint8Array(await file.arrayBuffer()), memberSizes);
    const csv = files.get(CSV);
    requireField(csv, 'invalid_archive');
    const { data, portraitName } = decodeSheet(csv);
    if (portraitName === '') {
      requireField(files.size === 1, 'invalid_portrait');
      return { ...data, portrait: null };
    }
    const type = [...images].find(([, name]) => name === portraitName)?.[0];
    const bytes = files.get(portraitName);
    requireField(type && bytes && files.size === 2, 'invalid_portrait');
    checkPortraitHeader(bytes, type);
    return { ...data, portrait: new Blob([bytes], { type }) };
  } catch (cause) {
    if (cause instanceof ArchiveError) throw cause;
    throw new ArchiveError('invalid_archive', cause);
  }
}

let database: Promise<IDBDatabase> | undefined;
function openDatabase() {
  if (!database) {
    database = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('streetfolio', 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore('characters', { keyPath: 'id' });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          database = undefined;
        };
        db.onclose = () => {
          database = undefined;
        };
        resolve(db);
      };
    }).catch((cause) => {
      database = undefined;
      throw new ArchiveError('storage_unavailable', cause);
    });
  }
  return database;
}

async function transaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('characters', mode);
      const request = operation(tx.objectStore('characters'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? request.error);
    });
  } catch (cause) {
    throw new ArchiveError('storage_unavailable', cause);
  }
}

export async function listCharacters() {
  const records = await transaction<Character[]>('readonly', (store) => store.getAll());
  return records.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export const isSaveConflict = (error: unknown) =>
  error instanceof ArchiveError && error.code === 'storage_conflict';

export async function readCharacter(id: string) {
  return transaction<Character | undefined>('readonly', (store) => store.get(id));
}

// A null version means the caller expects a new key. Legacy records can be
// compared directly using the timestamp already stored in every v1 dossier.
export function checkRevision(stored: Character | undefined, expected: string | null) {
  if ((stored ? (stored.updatedAt ?? '') : null) !== expected)
    throw new ArchiveError('storage_conflict');
}
async function changeCharacter(
  id: string,
  expected: string | null,
  change: (store: IDBObjectStore) => void,
) {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      // IndexedDB serializes readwrite transactions for the same store across tabs.
      // Issue the mutation inside the read callback to keep the transaction active.
      const tx = db.transaction('characters', 'readwrite');
      const store = tx.objectStore('characters');
      const read: IDBRequest<Character | undefined> = store.get(id);
      let failure: unknown;
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(failure ?? tx.error);
      read.onsuccess = () => {
        try {
          checkRevision(read.result, expected);
          change(store);
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
    });
  } catch (cause) {
    if (isSaveConflict(cause)) throw cause;
    throw new ArchiveError('storage_unavailable', cause);
  }
}

export async function saveCharacter(character: Character, expected: string | null) {
  const snapshot = structuredClone(character);
  const { portrait, ...data } = snapshot;
  checkCharacter(data);
  // A locally stored record must fit the same transfer format as an export.
  encodeSheet(data, portrait == null ? '' : portraitFileName(portrait));
  if (expected && Date.parse(snapshot.updatedAt) <= Date.parse(expected))
    throw new ArchiveError('invalid_character');
  await changeCharacter(snapshot.id, expected, (store) => store.put(snapshot));
}

export async function deleteCharacter(id: string, expected: string | null) {
  await changeCharacter(id, expected, (store) => store.delete(id));
}
