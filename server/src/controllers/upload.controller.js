import fs from 'node:fs/promises';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js';

export const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError(400, 'NO_FILE', 'Choose an image to upload.');
  }

  if (isCloudinaryConfigured()) {
    try {
      const uploaded = await cloudinary.uploader.upload(req.file.path, {
        folder: 'quizblitz',
        resource_type: 'image',
      });
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(201).json({
        success: true,
        data: {
          url: uploaded.secure_url,
          filename: uploaded.public_id,
          size: uploaded.bytes,
          mimeType: req.file.mimetype,
          provider: 'cloudinary',
        },
      });
    } catch (error) {
      await fs.unlink(req.file.path).catch(() => {});
      throw new AppError(502, 'UPLOAD_FAILED', `Cloudinary upload failed: ${error.message}`);
    }
  }

  const url = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
  return res.status(201).json({
    success: true,
    data: {
      url,
      filename: req.file.filename,
      size: req.file.size,
      mimeType: req.file.mimetype,
      provider: 'local',
    },
  });
});
