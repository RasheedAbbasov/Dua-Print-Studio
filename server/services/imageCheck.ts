import crypto from 'node:crypto';

export type SupportedMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ValidatedImage {
  mimeType: SupportedMimeType;
  sha256: string;
}

/**
 * Verifies real image format using magic bytes rather than trusting HTTP Content-Type.
 */
export function detectImageMimeType(buffer: Buffer): SupportedMimeType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function validateImageBuffer(buffer: Buffer, maxBytes: number): ValidatedImage {
  if (!buffer || buffer.length === 0) {
    throw new ImageValidationError('Please upload a non-empty image file.');
  }
  if (buffer.length > maxBytes) {
    const mb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw new ImageValidationError(`Image is too large. Please keep screenshots under ${mb} MB.`);
  }
  const mimeType = detectImageMimeType(buffer);
  if (!mimeType) {
    throw new ImageValidationError('Only JPEG, PNG, or WebP screenshots are supported.');
  }
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return { mimeType, sha256 };
}

export function hashTextKey(input: string): string {
  return crypto.createHash('sha256').update(input.trim().replace(/\s+/g, ' ')).digest('hex');
}

export class ImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageValidationError';
  }
}
