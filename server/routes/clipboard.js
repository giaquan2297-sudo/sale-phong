import { Router } from 'express';
import path from 'node:path';
import db, { IMAGES_DIR } from '../db.js';
import {
  copyFilesToOsClipboard,
  materializeImagesForClipboard,
} from '../services/clipboard.js';

const LOOPBACK_ADDRS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const ALLOWED_ORIGIN_RE =
  /^(https:\/\/([a-z0-9-]+\.)*sale-tro-hanoi\.pages\.dev|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/i;

function isLoopbackRequest(req) {
  const remote = String(req.socket?.remoteAddress || req.ip || '').trim();
  return LOOPBACK_ADDRS.has(remote);
}

function isAllowedOrigin(originHeader) {
  if (!originHeader) return true;
  return ALLOWED_ORIGIN_RE.test(String(originHeader).trim());
}

/**
 * Create router for loopback-only multi-file OS clipboard actions.
 */
export function createClipboardRouter({
  materializeFn = materializeImagesForClipboard,
  copyFilesFn = copyFilesToOsClipboard,
  database = db,
  platform = process.platform,
} = {}) {
  const router = Router();

  router.use((req, res, next) => {
    if (!isLoopbackRequest(req)) {
      return res.status(403).json({
        error: 'Chỉ cho phép thao tác clipboard ngay trên máy chạy Sale Trọ',
      });
    }
    const origin = req.headers.origin;
    if (!isAllowedOrigin(origin)) {
      return res.status(403).json({
        error: 'Origin không được phép truy cập clipboard nội bộ',
      });
    }
    next();
  });

  router.get('/status', (req, res) => {
    res.json({
      ok: true,
      supported: platform === 'darwin' || platform === 'win32',
      platform,
    });
  });

  router.post('/copy-images', async (req, res) => {
    const images = req.body?.images;
    if (!Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ error: 'Danh sách ảnh cần copy đang trống' });
    }
    if (images.length > 20) {
      return res.status(400).json({ error: 'Tối đa 20 ảnh mỗi lần copy' });
    }

    try {
      const { filePaths, failedCount } = await materializeFn(images, {
        db: database,
        imagesDir: IMAGES_DIR,
      });
      await copyFilesFn(filePaths);
      return res.json({
        ok: true,
        count: filePaths.length,
        failed: failedCount,
        files: filePaths.map((p) => path.basename(p)),
      });
    } catch (err) {
      const status = err?.message?.includes('không hỗ trợ') ? 501 : 500;
      return res.status(status).json({
        error: err?.message || 'Không copy được danh sách file ảnh vào clipboard',
      });
    }
  });

  return router;
}

export default createClipboardRouter();
