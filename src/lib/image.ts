import { apiFetch } from '../api/client';

/**
 * Downscale and re-encode an image entirely in the browser so we never upload
 * a multi-megabyte phone photo. Returns a JPEG blob.
 */
export async function compressImage(file: File, maxDim = 1280, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported');
    ctx.drawImage(bitmap, 0, 0, width, height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not process image'))),
        'image/jpeg',
        quality,
      );
    });
  } finally {
    bitmap.close();
  }
}

/** Compress, then upload the image and return its stored id. */
export async function uploadImage(file: File): Promise<string> {
  const blob = await compressImage(file);
  const { imageId } = await apiFetch<{ imageId: string }>('/upload', {
    method: 'POST',
    body: blob,
    headers: { 'Content-Type': blob.type || 'image/jpeg' },
  });
  return imageId;
}

export function imageUrl(imageId: string): string {
  return `/api/image?id=${encodeURIComponent(imageId)}`;
}
