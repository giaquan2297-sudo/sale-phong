import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  copyFilesToOsClipboard,
  materializeImagesForClipboard,
} from '../server/services/clipboard.js';

const PORT = parseInt(process.env.CLIPBOARD_HELPER_PORT || '4199', 10);
const HOST = '127.0.0.1';
const MAX_BODY_BYTES = 256 * 1024;
const LOOPBACK_ADDRS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const ALLOWED_ORIGIN_RE =
  /^(https:\/\/([a-z0-9-]+\.)*sale-tro-hanoi\.pages\.dev|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/i;

function isLoopback(req) {
  const remote = String(req.socket?.remoteAddress || '').trim();
  return LOOPBACK_ADDRS.has(remote);
}

function isAllowedOrigin(originHeader) {
  if (!originHeader) return true;
  return ALLOWED_ORIGIN_RE.test(String(originHeader).trim());
}

function applyCorsHeaders(res, originHeader) {
  if (originHeader && isAllowedOrigin(originHeader)) {
    res.setHeader('Access-Control-Allow-Origin', String(originHeader).trim());
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, limitBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        req.destroy();
        reject(new Error('Payload vượt quá giới hạn 256KB'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Dữ liệu JSON không hợp lệ'));
      }
    });
    req.on('error', reject);
  });
}

export function createClipboardHelperServer({
  materializeFn = materializeImagesForClipboard,
  copyFilesFn = copyFilesToOsClipboard,
  platform = process.platform,
} = {}) {
  return http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (!isLoopback(req)) {
      return sendJson(res, 403, { error: 'Chỉ cho phép kết nối từ chính máy Mac này' });
    }
    if (!isAllowedOrigin(origin)) {
      return sendJson(res, 403, { error: 'Origin không được phép truy cập tiện ích Clipboard' });
    }

    applyCorsHeaders(res, origin);

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const reqPath = (req.url || '/').split('?')[0];

    if (req.method === 'GET' && reqPath === '/api/clipboard/status') {
      return sendJson(res, 200, {
        ok: true,
        supported: platform === 'darwin' || platform === 'win32',
        platform,
        mode: 'clipboard-helper',
      });
    }

    if (req.method === 'POST' && reqPath === '/api/clipboard/copy-images') {
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        return sendJson(res, 400, { error: err?.message || 'Yêu cầu không hợp lệ' });
      }

      const images = body?.images;
      if (!Array.isArray(images) || images.length === 0) {
        return sendJson(res, 400, { error: 'Danh sách ảnh cần copy đang trống' });
      }
      if (images.length > 20) {
        return sendJson(res, 400, { error: 'Tối đa 20 ảnh mỗi lần copy' });
      }

      try {
        const { filePaths, failedCount } = await materializeFn(images, { db: null, imagesDir: '' });
        await copyFilesFn(filePaths);
        return sendJson(res, 200, {
          ok: true,
          count: filePaths.length,
          failed: failedCount,
          files: filePaths.map((p) => path.basename(p)),
        });
      } catch (err) {
        return sendJson(res, 500, {
          error: err?.message || 'Không copy được danh sách file ảnh vào clipboard',
        });
      }
    }

    return sendJson(res, 404, { error: 'Not found' });
  });
}

const isEntrypoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const server = createClipboardHelperServer();
  server.listen(PORT, HOST, () => {
    console.log(`Sale Tro Clipboard Helper listening on http://${HOST}:${PORT} (zero DB, zero web UI)`);
  });
}
