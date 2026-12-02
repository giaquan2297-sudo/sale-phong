import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  extractAllowedDriveId,
  materializeImagesForClipboard,
  resolveSafeLocalImagePath,
} from '../services/clipboard.js';
import { createClipboardRouter } from '../routes/clipboard.js';

test('extractAllowedDriveId accepts Drive URLs/IDs and rejects SSRF targets', () => {
  const validId = '1zYnDbQwXFoWQjXD_gfTeFYizDdQr_jQO';
  assert.equal(extractAllowedDriveId({ drive_file_id: validId }), validId);
  assert.equal(
    extractAllowedDriveId({ url: `https://lh3.googleusercontent.com/d/${validId}=w1000` }),
    validId
  );
  assert.equal(
    extractAllowedDriveId({ url: `/api/drive-image?id=${validId}` }),
    validId
  );
  assert.equal(
    extractAllowedDriveId({ url: `https://drive.google.com/file/d/${validId}/view` }),
    validId
  );

  // Reject SSRF / non-Drive URLs
  assert.equal(
    extractAllowedDriveId({ url: `http://169.254.169.254/latest/meta-data/?id=${validId}` }),
    ''
  );
  assert.equal(extractAllowedDriveId({ url: 'file:///etc/passwd' }), '');
  assert.equal(extractAllowedDriveId({ url: `https://evil.example.com/d/${validId}` }), '');
});

test('resolveSafeLocalImagePath resolves local files inside IMAGES_DIR and blocks traversal', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-local-test-'));
  try {
    const roomDir = path.join(tmpDir, '42');
    fs.mkdirSync(roomDir, { recursive: true });
    const imgPath = path.join(roomDir, 'photo-1.jpg');
    fs.writeFileSync(imgPath, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));

    assert.equal(
      resolveSafeLocalImagePath({ room_id: 42, filename: 'photo-1.jpg' }, null, tmpDir),
      imgPath
    );
    assert.equal(
      resolveSafeLocalImagePath({ url: '/images/42/photo-1.jpg' }, null, tmpDir),
      imgPath
    );

    // Path traversal attempts must return empty string
    assert.equal(
      resolveSafeLocalImagePath({ room_id: 42, filename: '../../etc/passwd' }, null, tmpDir),
      ''
    );
    assert.equal(
      resolveSafeLocalImagePath({ url: '/images/42/../../etc/passwd' }, null, tmpDir),
      ''
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('materializeImagesForClipboard stages separate original files in order without merging', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-mat-test-'));
  const imagesDir = path.join(tmpRoot, 'images');
  const cacheRoot = path.join(tmpRoot, 'clip-cache');

  try {
    fs.mkdirSync(path.join(imagesDir, '10'), { recursive: true });
    const localFile = path.join(imagesDir, '10', 'room.png');
    fs.writeFileSync(localFile, Buffer.from('local-png-bytes'));

    const driveId = '1zYnDbQwXFoWQjXD_gfTeFYizDdQr_jQO';
    const fetchedUrls = [];
    const mockFetch = async (url) => {
      fetchedUrls.push(url);
      const bytes = new TextEncoder().encode('drive-jpeg-bytes');
      return {
        ok: true,
        status: 200,
        headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'image/jpeg' : null) },
        arrayBuffer: async () => bytes.buffer,
      };
    };

    const result = await materializeImagesForClipboard(
      [
        { room_id: 10, filename: 'room.png', roomCode: 'P301' },
        { drive_file_id: driveId, roomCode: 'P301' },
      ],
      { db: null, fetchImpl: mockFetch, cacheRoot, imagesDir }
    );

    assert.equal(result.failedCount, 0);
    assert.equal(result.filePaths.length, 2);
    assert.deepEqual(
      result.filePaths.map((p) => path.basename(p)),
      ['phong-P301-anh-1.png', 'phong-P301-anh-2.jpg']
    );
    assert.equal(fs.readFileSync(result.filePaths[0], 'utf8'), 'local-png-bytes');
    assert.equal(fs.readFileSync(result.filePaths[1], 'utf8'), 'drive-jpeg-bytes');
    assert.equal(fetchedUrls.length, 1);
    assert.match(fetchedUrls[0], /^https:\/\/lh3\.googleusercontent\.com\/d\//);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('clipboard router enforces loopback/origin checks and invokes multi-file copy handler cleanly', async () => {
  const copiedBatches = [];
  const tmpFile1 = path.join(os.tmpdir(), 'clip-route-1.jpg');
  const tmpFile2 = path.join(os.tmpdir(), 'clip-route-2.jpg');

  const app = express();
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use(express.json());
  app.use(
    '/api/clipboard',
    createClipboardRouter({
      platform: 'darwin',
      database: null,
      materializeFn: async (imgs) => ({
        batchDir: os.tmpdir(),
        filePaths: imgs.length >= 2 ? [tmpFile1, tmpFile2] : [tmpFile1],
        failedCount: 0,
      }),
      copyFilesFn: async (paths) => {
        copiedBatches.push(paths);
        return { count: paths.length, platform: 'darwin' };
      },
    })
  );

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    // Status OK with allowed Cloudflare Pages origin
    const statusRes = await fetch(`${base}/api/clipboard/status`, {
      headers: { Origin: 'https://sale-tro-hanoi.pages.dev' },
    });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.headers.get('access-control-allow-private-network'), 'true');
    const statusJson = await statusRes.json();
    assert.deepEqual(statusJson, { ok: true, supported: true, platform: 'darwin' });

    // Reject unknown external origin
    const evilRes = await fetch(`${base}/api/clipboard/status`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(evilRes.status, 403);

    // Reject empty images array
    const emptyRes = await fetch(`${base}/api/clipboard/copy-images`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://sale-tro-hanoi.pages.dev',
      },
      body: JSON.stringify({ images: [] }),
    });
    assert.equal(emptyRes.status, 400);

    // Copy 2 separate files
    const copyRes = await fetch(`${base}/api/clipboard/copy-images`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://sale-tro-hanoi.pages.dev',
      },
      body: JSON.stringify({
        images: [{ id: 1 }, { id: 2 }],
      }),
    });
    assert.equal(copyRes.status, 200);
    const copyJson = await copyRes.json();
    assert.deepEqual(copyJson, {
      ok: true,
      count: 2,
      failed: 0,
      files: ['clip-route-1.jpg', 'clip-route-2.jpg'],
    });
    assert.equal(copiedBatches.length, 1);
    assert.deepEqual(copiedBatches[0], [tmpFile1, tmpFile2]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
