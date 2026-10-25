import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { MediaStorageProvider, UploadMediaInput, UploadedMedia } from '../media-storage.js';
import { InternalError } from '../../errors/index.js';
import { logger } from '../../logger/index.js';

export class LocalStorageProvider implements MediaStorageProvider {
  public readonly name = 'local';
  private uploadsRoot: string;

  constructor() {
    this.uploadsRoot = path.resolve(process.cwd(), 'uploads');
    if (!fs.existsSync(this.uploadsRoot)) {
      try {
        fs.mkdirSync(this.uploadsRoot, { recursive: true });
      } catch (err) {
        logger.error({ err, path: this.uploadsRoot }, 'Failed to initialize local uploads directory');
      }
    }
  }

  public isConfigured(): boolean {
    return true; // Local filesystem is always available in local environments
  }

  async upload(input: UploadMediaInput): Promise<UploadedMedia> {
    const isVideo = input.resourceType === 'video' || input.mimetype.startsWith('video/');
    const resourceType: 'image' | 'video' = isVideo ? 'video' : 'image';

    const ext = path.extname(input.originalname) || (isVideo ? '.mp4' : '.jpg');
    const safeBaseName = path
      .parse(input.originalname)
      .name.replace(/[^a-zA-Z0-9]/g, '-')
      .toLowerCase();
    const suffix = crypto.randomBytes(6).toString('hex');
    const fileName = `${safeBaseName}-${suffix}${ext}`;

    // Normalize folder: remove leading/trailing slashes and sanitize path traversal
    const safeSubFolder = input.folder.replace(/\.\./g, '').replace(/^\/+/, '');
    const targetDir = path.resolve(this.uploadsRoot, safeSubFolder);

    // Guard against path traversal
    if (!targetDir.startsWith(this.uploadsRoot)) {
      throw new InternalError('Invalid target storage path');
    }

    await fs.promises.mkdir(targetDir, { recursive: true });
    const targetFilePath = path.join(targetDir, fileName);

    await fs.promises.writeFile(targetFilePath, input.buffer);

    const relativePath = path.relative(this.uploadsRoot, targetFilePath).replace(/\\/g, '/');
    const publicUrl = `/uploads/${relativePath}`;

    logger.info({ publicUrl, fileName }, 'File stored in local development storage');

    return {
      url: publicUrl,
      providerId: `local:${relativePath}`,
      type: resourceType,
      bytes: input.buffer.length,
      format: ext.replace('.', ''),
    };
  }

  async delete(providerId: string): Promise<void> {
    if (!providerId.startsWith('local:')) {
      logger.warn({ providerId }, 'Provider ID is not a local storage identifier; skipping local delete');
      return;
    }

    const relativePath = providerId.slice(6).replace(/\.\./g, '');
    const targetFilePath = path.resolve(this.uploadsRoot, relativePath);

    // Guard against path traversal
    if (!targetFilePath.startsWith(this.uploadsRoot)) {
      logger.error({ targetFilePath }, 'Attempted path traversal deletion rejected');
      return;
    }

    try {
      if (fs.existsSync(targetFilePath)) {
        await fs.promises.unlink(targetFilePath);
        logger.info({ relativePath }, 'Local file removed');
      }
    } catch (error) {
      logger.error({ error, targetFilePath }, 'Failed to delete file from local storage');
      throw new InternalError('Failed to delete file from local storage');
    }
  }
}

export const localStorageProvider = new LocalStorageProvider();
