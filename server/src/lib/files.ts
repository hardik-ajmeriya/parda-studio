// Where uploaded photos live.
// - disk  (default in development): server/uploads, or UPLOAD_DIR
// - mongo (default in production): MongoDB GridFS, so photos survive restarts on hosts
//   without a persistent disk (Render free plan).
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import mongoose from 'mongoose';

export const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));
const driver = (): 'disk' | 'mongo' =>
  (process.env.STORAGE as 'disk' | 'mongo') || (process.env.NODE_ENV === 'production' ? 'mongo' : 'disk');

const MIME: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const BUCKET = 'uploads';
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db!, { bucketName: BUCKET });
const safe = (name: string) => /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/i.test(name) && !name.includes('..');

/** Saves a file under a key like "fabrics/123-abc.jpg" and returns its public URL. */
export async function saveFile(key: string, data: Buffer, contentType: string): Promise<string> {
  if (!safe(key)) throw new Error('Bad file name');
  if (driver() === 'mongo') {
    await new Promise<void>((resolve, reject) => {
      const up = bucket().openUploadStream(key, { metadata: { contentType } });
      up.on('error', reject).on('finish', () => resolve());
      up.end(data);
    });
  } else {
    const file = path.join(UPLOAD_ROOT, key);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
  }
  return `/uploads/${key}`;
}

/** Reads an uploaded file by its URL ("/uploads/fabrics/…"). */
export async function readFile(url: string): Promise<{ data: Buffer; contentType: string } | null> {
  const key = url.replace(/^\/uploads\//, '');
  if (!safe(key)) return null;
  const contentType = MIME[path.extname(key).toLowerCase()] ?? 'application/octet-stream';
  if (driver() === 'mongo') {
    const found = await bucket().find({ filename: key }).limit(1).toArray();
    if (!found.length) return null;
    const chunks: Buffer[] = [];
    for await (const c of bucket().openDownloadStreamByName(key)) chunks.push(c as Buffer);
    return { data: Buffer.concat(chunks), contentType };
  }
  const file = path.join(UPLOAD_ROOT, key);
  if (!file.startsWith(UPLOAD_ROOT) || !fs.existsSync(file)) return null;
  return { data: fs.readFileSync(file), contentType };
}

export async function deleteFile(url: string): Promise<void> {
  const key = url.replace(/^\/uploads\//, '');
  if (!safe(key)) return;
  if (driver() === 'mongo') {
    const found = await bucket().find({ filename: key }).toArray();
    for (const f of found) await bucket().delete(f._id);
  } else {
    const file = path.join(UPLOAD_ROOT, key);
    if (file.startsWith(UPLOAD_ROOT)) fs.rmSync(file, { force: true });
  }
}

/** Removes every uploaded file (used by the demo reset). */
export async function deleteAllFiles(): Promise<void> {
  if (driver() === 'mongo') {
    const db = mongoose.connection.db!;
    await db.collection(`${BUCKET}.files`).deleteMany({});
    await db.collection(`${BUCKET}.chunks`).deleteMany({});
  } else {
    fs.rmSync(path.join(UPLOAD_ROOT, 'fabrics'), { recursive: true, force: true });
  }
}

/** GET /uploads/<folder>/<file> */
export const uploadsRouter = Router();
uploadsRouter.get('/:folder/:file', async (req, res) => {
  const f = await readFile(`/uploads/${req.params.folder}/${req.params.file}`);
  if (!f) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } });
  res.set({ 'Content-Type': f.contentType, 'Cache-Control': 'public, max-age=604800' });
  return res.send(f.data);
});
