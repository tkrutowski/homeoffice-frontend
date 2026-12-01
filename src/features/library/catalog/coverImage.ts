/** Dłuższy bok po zmniejszeniu - model AI i tak skaluje obraz do ok. 1568 px. */
const COVER_MAX_SIDE_PX = 1568;
const COVER_JPEG_QUALITY = 0.8;
/** Limit backendu (większe = 413). */
export const COVER_MAX_BYTES = 5 * 1024 * 1024;

export type CoverImageErrorCode = 'UNSUPPORTED' | 'TOO_LARGE';

export class CoverImageError extends Error {
  constructor(readonly code: CoverImageErrorCode) {
    super(code === 'UNSUPPORTED' ? 'Nieobsługiwany format zdjęcia.' : 'Zdjęcie jest za duże.');
  }
}

/**
 * Zdjęcie okładki przed wysłaniem: dłuższy bok najwyżej 1568 px (mniejszych nie powiększamy),
 * przekodowanie do JPEG. Przy okazji HEIC z iPhone'a staje się JPEG-iem, o ile przeglądarka umie go
 * zdekodować (Safari). Orientacja EXIF uwzględniona (`imageOrientation: 'from-image'`).
 * @throws CoverImageError - nie da się zdekodować obrazu albo wynik nadal przekracza 5 MB.
 */
export async function prepareCoverImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new CoverImageError('UNSUPPORTED');
  }
  try {
    const scale = Math.min(1, COVER_MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new CoverImageError('UNSUPPORTED');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', COVER_JPEG_QUALITY));
    if (!blob) throw new CoverImageError('UNSUPPORTED');
    if (blob.size > COVER_MAX_BYTES) throw new CoverImageError('TOO_LARGE');
    return blob;
  } finally {
    bitmap.close();
  }
}
