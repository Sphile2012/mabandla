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
  notes: {
    types: {
      'application/pdf': ['pdf'],
      'image/jpeg': ['jpg', 'jpeg'],
      'image/png': ['png'],
      'image/webp': ['webp'],
    },
    max: 20 * 1024 * 1024,
  },
};

export function getUploadValidationError(kind, mimetype, originalname, size) {
  const rules = UPLOAD_RULES[kind];
  if (!rules) return { status: 400, message: 'Unsupported upload type.' };

  const ext = path.extname(originalname).slice(1).toLowerCase();
  const allowedExtensions = Object.values(rules.types).flat();
  if (!rules.types[mimetype]?.includes(ext)) {
    return { status: 415, message: `Unsupported file type. Allowed: ${[...new Set(allowedExtensions)].join(', ')}` };
  }
  if (size > rules.max) {
    return { status: 413, message: `File too large (max ${Math.round(rules.max / 1024 / 1024)}MB).` };
  }
  return null;
}
