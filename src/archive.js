import { makeZip, readZip } from './zip.js';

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
const memberSizes = new Map([[CSV, MAX_CSV], ...Array.from(images.values(), name => [name, MAX_PORTRAIT])]);
const steps = ['role', 'identity', 'stats', 'life', 'skills', 'gear', 'portrait', 'review'];
const decoder = new TextDecoder('utf-8', { fatal: true });
const encoder = new TextEncoder();
const unsafeKeys = new Set(['__proto__', 'prototype', 'constructor']);
const fieldName = /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/;
const isoDate = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const hasFormulaPrefix = /^(?:[\s\uFEFF]*[=+@-]|['\t\r\n])/u;

class ArchiveError extends Error {
  constructor(code, cause) {
    super(code, { cause });
    this.code = code;
  }
}

function requireField(condition, code = 'invalid_character') {
  if (!condition) throw new ArchiveError(code);
}

function checkValue(value, depth = 0) {
  requireField(depth <= 12);
  if (value === null || typeof value === 'boolean') return;
  if (typeof value === 'number') return requireField(Number.isFinite(value));
  if (typeof value === 'string') return requireField(value.length <= MAX_CSV);
  requireField(Array.isArray(value) || (value && Object.getPrototypeOf(value) === Object.prototype));
  for (const [key, child] of Object.entries(value)) {
    requireField(key.length <= MAX_CSV && !unsafeKeys.has(key));
    checkValue(child, depth + 1);
  }
}

function checkCharacter(data) {
  checkValue(data);
  const names = Object.keys(data);
  requireField(names.length <= 1022 && names.every(name => fieldName.test(name)));
  requireField(typeof data.id === 'string' && data.id.length > 0 && data.id.length <= 150);
  requireField(typeof data.handle === 'string' && data.handle.length <= 512);
  requireField(typeof data.role === 'string' && data.role.length <= 64);
  requireField(data.lang === undefined || ['it', 'en'].includes(data.lang));
  for (const date of [data.createdAt, data.updatedAt]) {
    requireField(typeof date === 'string' && isoDate.test(date) && Number.isFinite(Date.parse(date)));
  }
  requireField(steps.includes(data.step) && typeof data.finished === 'boolean');
  requireField(data.furthest === undefined || (Number.isInteger(data.furthest) && data.furthest >= 0 && data.furthest < steps.length));
}

function checkPortraitHeader(bytes, type) {
  let valid = false;
  if (type === 'image/png') valid = [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n);
  if (type === 'image/jpeg') valid = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === 'image/webp') {
    valid = String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  }
  requireField(valid, 'invalid_portrait');
}

function quote(cell) {
  return '"' + cell.replaceAll('"', '""') + '"';
}

function encodeSheet(data, portraitName) {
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
  const bytes = encoder.encode('\uFEFF' + rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n');
  requireField(bytes.length <= MAX_CSV, 'archive_too_large');
  return bytes;
}

// Four fixed columns; quoted fields can span lines and contain doubled quotes.
function parseSheet(text) {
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

function decodeSheet(bytes) {
  const [header, ...rows] = parseSheet(decoder.decode(bytes));
  requireField(header?.every((name, i) => name === HEADER[i]));
  const fields = new Map();
  for (const [version, name, type, cell] of rows) {
    requireField(version === VERSION, 'unsupported_version');
    requireField(fieldName.test(name) && !unsafeKeys.has(name) && !fields.has(name));
    let value = cell;
    if (name === 'portrait') {
      requireField(type === 'file');
    } else if (type === 'string') {
      if (value.startsWith("'") && hasFormulaPrefix.test(value.slice(1))) value = value.slice(1);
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
  fields.delete('portrait');
  const data = Object.fromEntries(fields);
  checkCharacter(data);
  return { data, portraitName };
}

export async function packCharacter(character) {
  const { portrait, ...data } = character;
  checkCharacter(data);
  const files = [];
  let portraitName = '';
  if (portrait != null) {
    requireField(portrait instanceof Blob && images.has(portrait.type), 'invalid_portrait');
    requireField(portrait.size <= MAX_PORTRAIT, 'archive_too_large');
    const bytes = new Uint8Array(await portrait.arrayBuffer());
    checkPortraitHeader(bytes, portrait.type);
    portraitName = images.get(portrait.type);
    files.push([portraitName, bytes]);
  }
  const csv = encodeSheet(data, portraitName);
  return makeZip([[CSV, csv], ...files]);
}

export async function unpackCharacter(file) {
  requireField(file instanceof Blob, 'invalid_archive');
  requireField(file.size <= MAX_ARCHIVE, 'archive_too_large');
  try {
    const files = await readZip(new Uint8Array(await file.arrayBuffer()), memberSizes);
    requireField(files.has(CSV), 'invalid_archive');
    const { data, portraitName } = decodeSheet(files.get(CSV));
    if (portraitName === '') {
      requireField(files.size === 1, 'invalid_portrait');
      return { ...data, portrait: null };
    }
    const type = [...images].find(([, name]) => name === portraitName)?.[0];
    requireField(type && files.has(portraitName) && files.size === 2, 'invalid_portrait');
    const bytes = files.get(portraitName);
    checkPortraitHeader(bytes, type);
    return { ...data, portrait: new Blob([bytes], { type }) };
  } catch (cause) {
    if (cause instanceof ArchiveError) throw cause;
    throw new ArchiveError('invalid_archive', cause);
  }
}

let database;
function openDatabase() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open('streetfolio', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('characters', { keyPath: 'id' });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          database = undefined;
        };
        db.onclose = () => { database = undefined; };
        resolve(db);
      };
    }).catch(cause => {
      database = undefined;
      throw new ArchiveError('storage_unavailable', cause);
    });
  }
  return database;
}

async function transaction(mode, operation) {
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
  const records = await transaction('readonly', store => store.getAll());
  return records.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export async function saveCharacter(character) {
  const snapshot = structuredClone(character);
  const { portrait, ...data } = snapshot;
  checkCharacter(data);
  if (portrait != null) {
    requireField(portrait instanceof Blob && images.has(portrait.type), 'invalid_portrait');
    requireField(portrait.size <= MAX_PORTRAIT, 'archive_too_large');
  }
  // A locally stored record must fit the same transfer format as an export.
  encodeSheet(data, portrait ? images.get(portrait.type) : '');
  await transaction('readwrite', store => store.put(snapshot));
}

export async function deleteCharacter(id) {
  await transaction('readwrite', store => store.delete(id));
}
