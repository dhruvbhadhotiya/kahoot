import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxPdfMb * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      file.mimetype === 'application/x-pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      return callback(new AppError(400, 'INVALID_PDF', 'Upload a text-based PDF file.'));
    }
    return callback(null, true);
  },
});

export const uploadPdf = upload.single('pdf');
