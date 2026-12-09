import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(currentDir, '..', '..', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const MIME_EXTENSIONS = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadsDir),
  filename: (_req, file, callback) => {
    const extension = MIME_EXTENSIONS[file.mimetype] || '';
    callback(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${extension}`);
  },
});

const fileFilter = (_req, file, callback) => {
  if (!MIME_EXTENSIONS[file.mimetype]) {
    return callback(
      new AppError(400, 'INVALID_FILE_TYPE', 'Only PNG, JPG, WEBP or GIF images are allowed.'),
    );
  }
  return callback(null, true);
};

export const uploadImage = multer({
  storage,
  fileFilter,
  limits: { fileSize: env.maxImageMb * 1024 * 1024 },
}).single('file');
