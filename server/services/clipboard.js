import { execFile as nodeExecFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import db, { IMAGES_DIR } from '../db.js';

const execFileAsync = promisify(nodeExecFile);

const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{15,80}$/;
const MAX_CLIPBOARD_FILES = 20;
const BATCH_TTL_MS = 60 * 60 * 1000;

const JXA_WRITE_FILES_SCRIPT = `
ObjC.import('AppKit');
ObjC.import('Foundation');
function run(argv) {
  if (!argv || argv.length === 0) throw new Error('No files');
  var pb = $.NSPasteboard.generalPasteboard;
  pb.clearContents;
  var items = $.NSMutableArray.alloc.init;
  for (var i = 0; i < argv.length; i++) {
    var item = $.NSPasteboardItem.alloc.init;
    var url = $.NSURL.fileURLWithPath(String(argv[i]));
    item.setStringForType(url.absoluteString, 'public.file-url');
    items.addObject(item);
  }
  var ok = pb.writeObjects(items);
  if (!ok) throw new Error('NSPasteboard.writeObjects failed');
  var waitSec = Math.min(0.8, 0.35 + argv.length * 0.03);
  $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(waitSec));
  return 'OK:' + Number(pb.pasteboardItems.count);
}
`.trim();

/**
 * Strictly extract a safe Google Drive file ID without accepting arbitrary external URLs.
 */
export function extractAllowedDriveId(image) {
  if (!image) return '';

  const explicit = String(image.drive_file_id || '').trim();
  if (DRIVE_ID_RE.test(explicit)) return explicit;

  const candidates = [image.url, image.remote_url].filter(Boolean).map(String);
  for (const raw of candidates) {
    const lh3 = raw.match(/^https?:\/\/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{15,80})(?:[=?&#/]|$)/i);
    if (lh3) return lh3[1];

    const proxyApi = raw.match(/^(?:https?:\/\/[^/]+)?\/api\/drive-image\?[^#]*\bid=([a-zA-Z0-9_-]{15,80})(?:&|$)/i);
    if (proxyApi) return proxyApi[1];

    const driveFile = raw.match(/^https?:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{15,80})(?:[/?#]|$)/i);
    if (driveFile) return driveFile[1];

    const driveOpen = raw.match(/^https?:\/\/drive\.google\.com\/[^#]*[?&]id=([a-zA-Z0-9_-]{15,80})(?:&|$)/i);
    if (driveOpen) return driveOpen[1];
  }

  return '';
}

function isUnderRoot(resolvedPath, rootDir) {
  const root = path.resolve(rootDir);
  return resolvedPath.startsWith(`${root}${path.sep}`);
}

/**
 * Resolve an image's local disk path strictly within IMAGES_DIR (rejects path traversal).
 */
export function resolveSafeLocalImagePath(image, database = db, imagesDir = IMAGES_DIR) {
  if (!image) return '';

  const candidates = [];

  if (Number(image.room_id) > 0 && image.filename) {
    candidates.push({
      roomId: String(parseInt(image.room_id, 10)),
      filename: String(image.filename),
    });
  }

  const urlStr = String(image.url || '');
  const urlMatch = urlStr.match(/^\/images\/(\d+)\/([^/?#]+)$/);
  if (urlMatch) {
    try {
      candidates.push({
        roomId: urlMatch[1],
        filename: decodeURIComponent(urlMatch[2]),
      });
    } catch {
      // ignore malformed URI sequence
    }
  }

  if (candidates.length === 0 && database && Number.isInteger(Number(image.id)) && Number(image.id) > 0) {
    try {
      const row = database
        .prepare('SELECT room_id, filename FROM room_images WHERE id = ?')
        .get(Number(image.id));
      if (row?.room_id && row?.filename) {
        candidates.push({
          roomId: String(row.room_id),
          filename: String(row.filename),
        });
      }
    } catch {
      // ignore DB lookup errors
    }
  }

  for (const item of candidates) {
    if (!item.filename || item.filename.includes('..') || item.filename.includes('/') || item.filename.includes('\\')) {
      continue;
    }
    const candidatePath = path.resolve(imagesDir, item.roomId, item.filename);
    if (!isUnderRoot(candidatePath, imagesDir)) {
      continue;
    }
    try {
      if (fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()) {
        return candidatePath;
      }
    } catch {
      // ignore stat failure
    }
  }

  return '';
}

function extFromContentType(contentType = '', fallback = 'jpg') {
  const lower = String(contentType || '').toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  return fallback;
}

function sanitizeRoomCode(code = '') {
  return String(code || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildClipboardFileName(roomCode, index, ext = 'jpg') {
  const cleanCode = sanitizeRoomCode(roomCode);
  const num = Number(index) + 1;
  return cleanCode ? `phong-${cleanCode}-anh-${num}.${ext}` : `phong-anh-${num}.${ext}`;
}

function pruneOldClipboardBatches(cacheRoot, maxAgeMs = BATCH_TTL_MS) {
  try {
    const now = Date.now();
    for (const entry of fs.readdirSync(cacheRoot, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith('batch-')) continue;
      const fullPath = path.join(cacheRoot, entry.name);
      try {
        const stat = fs.statSync(fullPath);
        if (now - stat.mtimeMs > maxAgeMs) {
          fs.rmSync(fullPath, { recursive: true, force: true });
        }
      } catch {
        // ignore individual cleanup errors
      }
    }
  } catch {
    // ignore cleanup errors
  }
}

function findCachedDriveFile(driveCacheDir, driveId) {
  for (const ext of ['jpg', 'png', 'webp']) {
    const p = path.join(driveCacheDir, `${driveId}.${ext}`);
    try {
      if (fs.existsSync(p) && fs.statSync(p).size > 0) {
        return { filePath: p, ext };
      }
    } catch {
      // ignore
    }
  }
  return null;
}

async function fetchAndCacheDriveImage(driveId, driveCacheDir, fetchImpl = fetch) {
  const cached = findCachedDriveFile(driveCacheDir, driveId);
  if (cached) return cached;

  const targetUrl = `https://lh3.googleusercontent.com/d/${encodeURIComponent(driveId)}=w1600`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const resp = await fetchImpl(targetUrl, { signal: controller.signal });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const contentType = resp.headers?.get?.('content-type') || '';
    if (contentType && !contentType.toLowerCase().startsWith('image/')) {
      throw new Error(`Invalid content-type: ${contentType}`);
    }
    const ext = extFromContentType(contentType, 'jpg');
    const finalPath = path.join(driveCacheDir, `${driveId}.${ext}`);
    const tmpPath = path.join(
      driveCacheDir,
      `.${driveId}.${process.pid}.${crypto.randomBytes(3).toString('hex')}.tmp`
    );

    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.length === 0) {
      throw new Error('Empty image body');
    }

    fs.writeFileSync(tmpPath, buf);
    fs.renameSync(tmpPath, finalPath);
    return { filePath: finalPath, ext };
  } finally {
    clearTimeout(timer);
  }
}

async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  async function runNext() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      try {
        results[idx] = { status: 'fulfilled', value: await worker(items[idx], idx) };
      } catch (err) {
        results[idx] = { status: 'rejected', reason: err };
      }
    }
  }

  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () => runNext());
  await Promise.all(runners);
  return results;
}

/**
 * Download/stage 1..20 separate image files into a fresh temporary batch folder for OS file clipboard.
 */
export async function materializeImagesForClipboard(
  images = [],
  {
    db: database = db,
    fetchImpl = fetch,
    cacheRoot = path.join(os.tmpdir(), 'sale-tro-clipboard'),
    imagesDir = IMAGES_DIR,
  } = {}
) {
  if (!Array.isArray(images) || images.length === 0) {
    throw new Error('Chưa có ảnh phòng nào được chọn');
  }

  const list = images.slice(0, MAX_CLIPBOARD_FILES);
  const driveCacheDir = path.join(cacheRoot, 'drive-cache');
  const batchDir = path.join(cacheRoot, `batch-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`);

  fs.mkdirSync(driveCacheDir, { recursive: true });
  fs.mkdirSync(batchDir, { recursive: true });
  pruneOldClipboardBatches(cacheRoot);

  const settled = await mapWithConcurrency(list, 4, async (img, idx) => {
    const localPath = resolveSafeLocalImagePath(img, database, imagesDir);
    if (localPath) {
      const ext = (path.extname(localPath).replace('.', '').toLowerCase() || 'jpg').replace('jpeg', 'jpg');
      const outPath = path.join(batchDir, buildClipboardFileName(img?.roomCode, idx, ext));
      fs.copyFileSync(localPath, outPath);
      return outPath;
    }

    let driveId = extractAllowedDriveId(img);
    if (!driveId && database && Number.isInteger(Number(img?.id)) && Number(img.id) > 0) {
      try {
        const row = database.prepare('SELECT remote_url FROM room_images WHERE id = ?').get(Number(img.id));
        if (row?.remote_url) {
          driveId = extractAllowedDriveId({ url: row.remote_url });
        }
      } catch {
        // ignore DB error
      }
    }

    if (!driveId) {
      throw new Error('Ảnh không có nguồn hợp lệ trên máy hoặc Google Drive');
    }

    const cached = await fetchAndCacheDriveImage(driveId, driveCacheDir, fetchImpl);
    const outPath = path.join(batchDir, buildClipboardFileName(img?.roomCode, idx, cached.ext));
    fs.copyFileSync(cached.filePath, outPath);
    return outPath;
  });

  const filePaths = [];
  let failedCount = 0;
  for (const res of settled) {
    if (res?.status === 'fulfilled' && res.value) {
      filePaths.push(res.value);
    } else {
      failedCount++;
    }
  }

  if (filePaths.length === 0) {
    fs.rmSync(batchDir, { recursive: true, force: true });
    throw new Error('Không tải được ảnh phòng nào vào clipboard');
  }

  return { batchDir, filePaths, failedCount };
}

/**
 * Copy multiple separate file URLs into the OS clipboard (Finder-style NSURL array on macOS).
 */
export async function copyFilesToOsClipboard(
  filePaths = [],
  { platform = process.platform, execFileImpl = execFileAsync } = {}
) {
  if (!Array.isArray(filePaths) || filePaths.length === 0) {
    throw new Error('Không có file ảnh nào để copy vào clipboard');
  }

  const resolvedPaths = filePaths.map((p) => path.resolve(String(p || '')));
  for (const p of resolvedPaths) {
    if (!fs.existsSync(p)) {
      throw new Error(`Không tìm thấy file ảnh tạm: ${path.basename(p)}`);
    }
  }

  if (platform === 'darwin') {
    const { stdout } = await execFileImpl(
      '/usr/bin/osascript',
      ['-l', 'JavaScript', '-e', JXA_WRITE_FILES_SCRIPT, '--', ...resolvedPaths],
      { timeout: 10000 }
    );
    const out = String(stdout || '').trim();
    const expected = `OK:${resolvedPaths.length}`;
    if (out !== expected) {
      throw new Error(`Clipboard macOS phản hồi bất thường (${out || 'trống'}, kỳ vọng ${expected})`);
    }
    return { count: resolvedPaths.length, platform };
  }

  if (platform === 'win32') {
    await execFileImpl(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', 'Set-Clipboard -Path $args', ...resolvedPaths],
      { timeout: 10000 }
    );
    return { count: resolvedPaths.length, platform };
  }

  throw new Error(`Hệ điều hành (${platform}) chưa hỗ trợ copy nhiều file ảnh trực tiếp vào clipboard`);
}
