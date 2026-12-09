import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError(400, 'NO_FILE', 'Choose an image to upload.');
  }

  // Local storage is the default. Cloudinary can be wired in here when
  // CLOUDINARY_URL is configured; the API shape stays the same.
  if (env.cloudinaryUrl) {
    // eslint-disable-next-line no-console
    console.warn('[upload] CLOUDINARY_URL is set but Cloudinary is not enabled in this build; using local storage.');
  }

  const url = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
  res.status(201).json({
    success: true,
    data: {
      url,
      filename: req.file.filename,
      size: req.file.size,
      mimeType: req.file.mimetype,
    },
  });
});
