import fs from 'node:fs';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';

if (env.cloudinaryUrl) {
  const match = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(env.cloudinaryUrl);
  if (match) {
    cloudinary.config({
      api_key: decodeURIComponent(match[1]),
      api_secret: decodeURIComponent(match[2]),
      cloud_name: match[3],
      secure: true,
    });
  }
}

export const isCloudinaryConfigured = () => Boolean(env.cloudinaryUrl);
export default cloudinary;
