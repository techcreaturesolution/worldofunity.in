import { v2 as cloudinary } from 'cloudinary';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { cloudinaryLive, env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

export const uploadRoot = path.resolve(env.uploadDir);
fs.mkdirSync(uploadRoot, { recursive: true });

const EXT: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };

const storage = cloudinaryLive()
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: uploadRoot,
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${EXT[file.mimetype]}`),
    });

export const imageUpload = multer({
  storage,
  limits: { fileSize: env.uploadMaxKb * 1024, files: 10 },
  fileFilter: (_req, file, cb) => (EXT[file.mimetype] ? cb(null, true) : cb(new HttpError(400, 'Only JPG, PNG, WebP or GIF images are allowed'))),
});

function uploadToCloudinary(buffer: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: env.cloudinary.folder, resource_type: 'image' }, (err, res) => {
      if (err || !res?.secure_url) return reject(err || new Error('Cloudinary upload failed'));
      resolve(res.secure_url);
    });
    stream.end(buffer);
  });
}

/** Saves uploaded images to Cloudinary when configured, or returns local /uploads URLs. */
export async function storeUploadedImages(files: Express.Multer.File[]): Promise<string[]> {
  if (!cloudinaryLive()) return files.map((f) => `/uploads/${f.filename}`);
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
  return Promise.all(files.map((f) => uploadToCloudinary(f.buffer)));
}

export const csvUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
