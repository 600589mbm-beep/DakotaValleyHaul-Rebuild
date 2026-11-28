const MiB = 1024 * 1024;
export const MAX_PHOTO_BYTES = 10 * MiB;
export const MAX_PHOTOS_BYTES = 25 * MiB;
export const MAX_QUOTE_BYTES = MAX_PHOTOS_BYTES + MiB;
export const MAX_PHOTOS = 6;

export async function readQuoteForm(request) {
  const contentType = request.headers.get('content-type') || '';
  if (!/^multipart\/form-data\s*;/i.test(contentType) || !request.body) {
    return { status: 400, error: 'Upload the photos using the quote form.' };
  }
  const tooLarge = { status: 413, error: 'Use up to 6 photos, 10 MB each and 25 MB total.' };
  if (Number(request.headers.get('content-length')) > MAX_QUOTE_BYTES) return tooLarge;
  let bytes = 0;
  let exceeded = false;
  const bounded = request.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > MAX_QUOTE_BYTES) {
        exceeded = true;
        controller.error(new Error('Quote upload exceeds body limit'));
        return;
      }
      controller.enqueue(chunk);
    },
  }));
  try {
    return { formData: await new Response(bounded, { headers: { 'content-type': contentType } }).formData() };
  } catch {
    return exceeded ? tooLarge : { status: 400, error: 'The photo upload could not be read. Please choose your photos again.' };
  }
}

const ascii = (bytes, offset, length = 4) => String.fromCharCode(...bytes.subarray(offset, offset + length));
const hevcBrands = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs']);
const heifBrands = new Set(['mif1', 'msf1', 'miaf', 'heif']);
const isGenericType = type => !type || type === 'application/octet-stream';

export async function quotePhotoFormat(file) {
  if (!file || typeof file.slice !== 'function' || !file.size) return null;
  const bytes = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const u32 = (offset, little = false) => new DataView(bytes.buffer).getUint32(offset, little);
  let format;
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    format = 'jpeg';
  } else if (bytes.length >= 24 && bytes[0] === 0x89 && ascii(bytes, 1, 3) === 'PNG' &&
    bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10 && u32(8) === 13 && ascii(bytes, 12) === 'IHDR') {
    format = 'png';
  } else if (bytes.length >= 20 && ascii(bytes, 0) === 'RIFF' && ascii(bytes, 8) === 'WEBP' &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(ascii(bytes, 12)) && u32(4, true) === file.size - 8) {
    format = 'webp';
  } else if (bytes.length >= 16 && ascii(bytes, 4) === 'ftyp') {
    const length = u32(0);
    if (length >= 16 && length <= bytes.length && length % 4 === 0) {
      const brands = [ascii(bytes, 8)];
      for (let offset = 16; offset < length; offset += 4) brands.push(ascii(bytes, offset));
      if (!brands.some(brand => brand === 'avif' || brand === 'avis')) {
        if (brands.some(brand => hevcBrands.has(brand))) format = 'heic';
        else if (brands.some(brand => heifBrands.has(brand))) format = 'heif';
      }
    }
  }
  if (!format) return null;
  const type = (file.type || '').toLowerCase();
  const expected = format === 'heic' || format === 'heif'
    ? /^image\/(heic|heif)(-sequence)?$/.test(type)
    : type === `image/${format}` || (format === 'jpeg' && type === 'image/jpg');
  return isGenericType(type) || expected ? format : null;
}
