// The export uses standard, uncompressed ZIP members. JPEG, PNG and WebP are
// already compressed. Imports also accept ordinary DEFLATE-compressed ZIPs.
type Bytes = Uint8Array<ArrayBuffer>;
export type ZipMember = readonly [name: string, data: Bytes];
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) {
    value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return value;
});

function crc32(bytes: Bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}

function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('invalid_archive');
}

export function makeZip(files: readonly ZipMember[]) {
  const members = [];
  const directory = [];
  let position = 0;
  let directorySize = 0;
  for (const [filename, body] of files) {
    const name = encoder.encode(filename);
    const crc = crc32(body);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, LOCAL, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 filenames.
    local.setUint16(12, 0x21, true); // 1980-01-01 in the DOS date format.
    local.setUint32(14, crc, true);
    local.setUint32(18, body.length, true);
    local.setUint32(22, body.length, true);
    local.setUint16(26, name.length, true);
    members.push(local.buffer, name, body);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, CENTRAL, true);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer, 6, 26).set(new Uint8Array(local.buffer, 4, 26));
    entry.setUint32(42, position, true);
    directory.push(entry.buffer, name);
    directorySize += entry.byteLength + name.length;
    position += local.byteLength + name.length + body.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, END, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, position, true);
  return new Blob([...members, ...directory, end.buffer], { type: 'application/zip' });
}

async function inflate(body: Bytes, size: number) {
  const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const result = new Uint8Array(size);
  let position = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      check(position + value.length <= size);
      result.set(value, position);
      position += value.length;
    }
  } finally {
    await reader.cancel();
  }
  check(position === size);
  return result;
}

export async function readZip(bytes: Bytes, allowedSizes: ReadonlyMap<string, number>) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (position: number) => view.getUint16(position, true);
  const u32 = (position: number) => view.getUint32(position, true);
  let end = bytes.length - 22;
  const earliest = Math.max(0, end - 65535); // ZIP comment length is 16 bits.
  while (end >= earliest && (u32(end) !== END || end + 22 + u16(end + 20) !== bytes.length)) end--;
  check(end >= earliest && u16(end + 4) === 0 && u16(end + 6) === 0);
  const entries = u16(end + 10);
  let position = u32(end + 16);
  check(entries > 0 && entries <= 32 && u16(end + 8) === entries);
  check(position + u32(end + 12) === end);
  const centralStart = position;
  const result = new Map<string, Bytes>();

  for (let index = 0; index < entries; index++) {
    check(position + 46 <= end && u32(position) === CENTRAL);
    const flags = u16(position + 8);
    const method = u16(position + 10);
    const crc = u32(position + 16);
    const compressedSize = u32(position + 20);
    const size = u32(position + 24);
    const nameSize = u16(position + 28);
    const nameStart = position + 46;
    const local = u32(position + 42);
    check(nameStart + nameSize <= end);
    const name = decoder.decode(bytes.subarray(nameStart, nameStart + nameSize));
    position = nameStart + nameSize + u16(position + 30) + u16(position + 32);
    check(position <= end);
    const limit = allowedSizes.get(name);
    if (limit === undefined) continue; // Ignore unrelated files, never extract them.
    check(!result.has(name) && size <= limit);
    check(!(flags & ~0x080e) && (method === 0 || method === 8));
    check(local + 30 <= centralStart && u32(local) === LOCAL);
    check(u16(local + 6) === flags && u16(local + 8) === method);
    const localNameEnd = local + 30 + u16(local + 26);
    const bodyStart = localNameEnd + u16(local + 28);
    check(bodyStart + compressedSize <= centralStart);
    check(decoder.decode(bytes.subarray(local + 30, localNameEnd)) === name);
    const compressed = bytes.subarray(bodyStart, bodyStart + compressedSize);
    const body = method === 0 ? compressed : await inflate(compressed, size);
    check(body.length === size && crc32(body) === crc);
    result.set(name, body);
  }
  check(position === end);
  return result;
}
