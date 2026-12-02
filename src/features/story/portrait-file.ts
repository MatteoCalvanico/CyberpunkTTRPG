export async function getPortrait(file: Blob): Promise<Blob> {
  if (!file || file.size === 0 || file.size > 8 * 1024 * 1024) throw Error('size');
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  let type = '';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) type = 'image/png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) type = 'image/jpeg';
  if (
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  )
    type = 'image/webp';
  if (!type) throw Error('type');
  const blob = file.slice(0, file.size, type);
  const url = URL.createObjectURL(blob);
  try {
    await new Promise<void>((resolve, reject) => {
      const pic = new Image();
      pic.onload = () => resolve();
      pic.onerror = reject;
      pic.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
  return blob;
}
