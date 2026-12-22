import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectImageMimeType,
  hashTextKey,
  ImageValidationError,
  validateImageBuffer,
} from './imageCheck.js';

const JPEG_BUF = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const PNG_BUF = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const WEBP_BUF = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1');

test('detectImageMimeType recognizes JPEG, PNG, and WebP magic bytes', () => {
  assert.equal(detectImageMimeType(JPEG_BUF), 'image/jpeg');
  assert.equal(detectImageMimeType(PNG_BUF), 'image/png');
  assert.equal(detectImageMimeType(WEBP_BUF), 'image/webp');
});

test('detectImageMimeType rejects spoofed text/HTML buffers', () => {
  assert.equal(detectImageMimeType(Buffer.from('<html>not an image</html>')), null);
  assert.equal(detectImageMimeType(Buffer.from('tiny')), null);
});

test('validateImageBuffer returns mimeType and deterministic sha256', () => {
  const r1 = validateImageBuffer(PNG_BUF, 1024);
  const r2 = validateImageBuffer(PNG_BUF, 1024);
  assert.equal(r1.mimeType, 'image/png');
  assert.equal(r1.sha256, r2.sha256);
  assert.equal(r1.sha256.length, 64);
});

test('validateImageBuffer rejects oversized or empty buffers', () => {
  assert.throws(() => validateImageBuffer(Buffer.alloc(0), 1024), ImageValidationError);
  assert.throws(() => validateImageBuffer(PNG_BUF, 4), ImageValidationError);
  assert.throws(() => validateImageBuffer(Buffer.from('plain text file content'), 1024), ImageValidationError);
});

test('hashTextKey normalizes surrounding and repeated whitespace', () => {
  assert.equal(hashTextKey('  Rabbi   zidni ilma  '), hashTextKey('Rabbi zidni ilma'));
});
