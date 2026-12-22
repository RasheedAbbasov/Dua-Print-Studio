const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.85;

/**
 * Downscales large phone screenshots before upload to cut vision tokens and speed up uploads,
 * while preserving sharp Arabic diacritics.
 */
export async function compressImageForUpload(file: File): Promise<{
  blob: Blob;
  previewUrl: string;
  fileName: string;
}> {
  const previewUrl = URL.createObjectURL(file);

  // Small files (< 450 KB) can be uploaded as-is if already JPEG/PNG/WebP
  if (file.size <= 450 * 1024 && /^image\/(jpeg|png|webp)$/.test(file.type)) {
    return { blob: file, previewUrl, fileName: file.name || 'screenshot.png' };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return { blob: file, previewUrl, fileName: file.name || 'screenshot.jpg' };
    }

    // White background so transparent PNGs stay readable in JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const compressed = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', JPEG_QUALITY);
    });

    if (!compressed) {
      return { blob: file, previewUrl, fileName: file.name || 'screenshot.jpg' };
    }

    return {
      blob: compressed,
      previewUrl,
      fileName: file.name.replace(/\.[^.]+$/, '') + '.jpg',
    };
  } catch {
    return { blob: file, previewUrl, fileName: file.name || 'screenshot.jpg' };
  }
}
