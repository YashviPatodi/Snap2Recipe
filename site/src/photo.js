import {Trouble} from './engine/gemini.js';

const LONGEST = 1536;

/** Opens a photo, turns it the right way up, and shrinks it: a dish is as recognisable at 1536 pixels as at 12 megapixels. */
export async function prepare(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, {imageOrientation: 'from-image'});
  } catch {
    throw new Trouble('photo', 'That file didn’t open as a photo. Try a JPG, PNG or WebP.');
  }
  const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const paint = canvas.getContext('2d');
  paint.fillStyle = '#fff';
  paint.fillRect(0, 0, canvas.width, canvas.height);
  paint.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const url = canvas.toDataURL('image/jpeg', 0.86);
  return {url, type: 'image/jpeg', data: url.split(',')[1]};
}
