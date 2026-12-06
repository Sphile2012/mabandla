import path from 'node:path';

export const UPLOAD_RULES = {
  video: {
    types: { 'video/mp4': ['mp4'], 'video/webm': ['webm'], 'video/quicktime': ['mov'] },
    max: 500 * 1024 * 1024,
  },
  image: {
    types: { 'image/jpeg': ['jpg', 'jpeg'], 'image/png': ['png'], 'image/webp': ['webp'] },
    max: 5 * 1024 * 1024,
  },
  profilePhoto: {
    types: { 'image/jpeg': ['jpg', 'jpeg'], 'image/png': ['png'], 'image/webp': ['webp'] },
    max: 20 * 1024 * 1024,
  },
  notes: {
    types: {
      'application/pdf': ['pdf'],
      'image/jpeg': ['jpg', 'jpeg'],
      'image/png': ['png'],
      'image/webp': ['webp'],
      'image/heic': ['heic'],
      'image/heif': ['heif'],
    },
    max: 20 * 1024 * 1024,
  },
};

export function getUploadValidationError(kind, mimetype, originalname, size) {
  const rules = UPLOAD_RULES[kind];
  if (!rules) return { status: 400, message: 'Unsupported upload type.' };

  if (typeof originalname !== 'string' || !Number.isSafeInteger(size) || size <= 0) {
    return { status: 400, message: 'A valid file name and positive file size are required.' };
  }

  const ext = path.extname(originalname).slice(1).toLowerCase();
  const allowedExtensions = Object.values(rules.types).flat();
  const normalizedMimeType = typeof mimetype === 'string'
    ? mimetype.split(';', 1)[0].trim().toLowerCase()
    : '';
  if (!rules.types[normalizedMimeType]?.includes(ext)) {
    return { status: 415, message: `Unsupported file type. Allowed: ${[...new Set(allowedExtensions)].join(', ')}` };
  }
  if (size > rules.max) {
    return { status: 413, message: `File too large (max ${Math.round(rules.max / 1024 / 1024)}MB).` };
  }
  return null;
}
