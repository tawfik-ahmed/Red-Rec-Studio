import imageCompression from 'browser-image-compression';
import { TRANSLATIONS } from '../i18n';

const MAX_IMAGE_BYTES = 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml'
]);

export async function compressImage(file) {
  const lang = localStorage.getItem('redrec-lang') === 'en' ? 'en' : 'ar';
  const t = TRANSLATIONS[lang];

  if (!file || !ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error(t.photoInvalidType);
  }
  if (file.size <= MAX_IMAGE_BYTES) return file;

  try {
    const compressedFile = await imageCompression(file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 2560,
      maxIteration: 20,
      initialQuality: 0.9,
      fileType: 'image/webp',
      useWebWorker: false
    });

    if (compressedFile.size > MAX_IMAGE_BYTES) {
      throw new Error(t.photoCompressionFailed);
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    return new File([compressedFile], `${baseName}.webp`, {
      type: 'image/webp',
      lastModified: Date.now()
    });
  } catch {
    throw new Error(t.photoCompressionFailed);
  }
}
