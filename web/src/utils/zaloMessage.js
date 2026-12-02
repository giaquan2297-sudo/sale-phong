import { formatPrice } from './format.js';

/**
 * Build a tenant-safe Zalo message.
 * NEVER includes address (house number), private_note, or landlord phone/zalo.
 */
export function buildZaloMessage(rooms, settings = {}, options = {}) {
  const {
    includeGreeting = true,
    includeSignature = true,
    includeUtilities = true,
    includeAmenities = true,
    includeDescription = true,
    includePhotoLink = true,
    albumUrl = '',
    customGreeting,
    customSignature,
  } = options;

  const lines = [];
  const greeting = (customGreeting ?? settings.zalo_greeting ?? '').trim();
  const signature = (customSignature ?? settings.zalo_signature ?? '').trim();

  if (includeGreeting && greeting) {
    lines.push(greeting, '');
  }

  rooms.forEach((room, index) => {
    const titleParts = [];
    if (room.code) titleParts.push(`[${room.code}]`);
    titleParts.push(room.room_type || 'Phòng trọ');
    const location = [room.street, room.district].filter(Boolean).join(', ');
    if (location) titleParts.push(`— ${location}`);

    lines.push(`${rooms.length > 1 ? `${index + 1}. ` : ''}${titleParts.join(' ')}`);

    const priceLine = [`Giá: ${formatPrice(room.price)}`];
    if (room.area_m2) priceLine.push(`Diện tích: ~${room.area_m2}m²`);
    if (room.deposit && room.deposit !== room.price) {
      priceLine.push(`Cọc: ${formatPrice(room.deposit)}`);
    } else if (room.deposit) {
      priceLine.push('Cọc 1 đóng 1');
    }
    lines.push(`• ${priceLine.join(' | ')}`);

    if (room.available_from) {
      lines.push(`• Thời gian vào: ${room.available_from}`);
    }

    if (includeUtilities && (room.electric_price || room.water_price)) {
      const util = [];
      if (room.electric_price) util.push(`Điện ${room.electric_price}`);
      if (room.water_price) util.push(`Nước ${room.water_price}`);
      lines.push(`• Dịch vụ: ${util.join(', ')}`);
    }

    if (includeAmenities && room.amenities) {
      lines.push(`• Nội thất & tiện ích: ${room.amenities}`);
    }

    if (includeDescription && room.description) {
      lines.push(`• Mô tả: ${room.description}`);
    }

    if (index < rooms.length - 1) {
      lines.push('');
    }
  });

  if (includePhotoLink && albumUrl && String(albumUrl).trim()) {
    lines.push('', `📸 Xem trọn bộ ảnh thực tế: ${String(albumUrl).trim()}`);
  }

  if (includeSignature && signature) {
    lines.push('', signature);
  }

  return lines.join('\n');
}

export function getImageFetchUrl(image) {
  if (!image) return '';
  if (image.filename) {
    return image.url || `/images/${image.room_id}/${image.filename}`;
  }
  const explicitDriveId =
    image.drive_file_id && /^[a-zA-Z0-9_-]{15,80}$/.test(String(image.drive_file_id))
      ? String(image.drive_file_id)
      : '';
  const urlMatch = String(image.url || '').match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{15,80})/);
  const driveId = explicitDriveId || (urlMatch ? urlMatch[1] : '');
  if (driveId) {
    return `/api/drive-image?id=${encodeURIComponent(driveId)}`;
  }
  if (image.id && Number(image.id) > 0) {
    return `/api/images/${image.id}/proxy`;
  }
  return image.url || '';
}

export function buildImageDownloadName(roomCode, index, mimeType = 'image/jpeg') {
  const cleanCode = String(roomCode || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const ext = String(mimeType || '').includes('png')
    ? 'png'
    : String(mimeType || '').includes('webp')
      ? 'webp'
      : 'jpg';
  const num = Number(index) + 1;
  return cleanCode ? `phong-${cleanCode}-anh-${num}.${ext}` : `phong-anh-${num}.${ext}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toAbsoluteUrl(url, origin = '') {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s) || s.startsWith('data:') || s.startsWith('blob:')) return s;
  const base = origin ? String(origin).replace(/\/$/, '') : '';
  return base ? `${base}${s.startsWith('/') ? '' : '/'}${s}` : s;
}

export function buildZaloRichHtml(messageText, images = [], origin = '') {
  const paragraphs = String(messageText || '')
    .split('\n')
    .map((line) => (line.trim() ? `<p style="margin:0 0 6px 0;">${escapeHtml(line)}</p>` : '<br/>'))
    .join('');

  const imgTags = (images || [])
    .slice(0, 12)
    .map((img, idx) => {
      const src = toAbsoluteUrl(getImageFetchUrl(img), origin);
      if (!src) return '';
      return `<img src="${escapeHtml(src)}" alt="Ảnh phòng ${idx + 1}" style="max-width:480px;border-radius:8px;margin:4px 6px 4px 0;display:inline-block;" />`;
    })
    .filter(Boolean)
    .join('');

  return `<div style="font-family:sans-serif;font-size:14px;line-height:1.5;color:#0f172a;">${paragraphs}${imgTags ? `<div style="margin-top:8px;">${imgTags}</div>` : ''}</div>`;
}

export async function fetchImageBlob(image, timeoutMs = 8000) {
  const url = getImageFetchUrl(image);
  if (!url) throw new Error('Thiếu URL ảnh');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.blob();
  } finally {
    clearTimeout(timer);
  }
}

export async function blobToPngBlob(srcBlob) {
  const objectUrl = URL.createObjectURL(srcBlob);
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width || 1;
        canvas.height = img.naturalHeight || img.height || 1;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Không thể chuyển ảnh sang clipboard'));
        }, 'image/png');
      };
      img.onerror = () => reject(new Error('Không đọc được ảnh'));
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Fetch an image and convert to full-resolution PNG Blob for reliable clipboard pasting.
 */
export async function imageToPngBlob(image, timeoutMs = 8000) {
  const srcBlob = await fetchImageBlob(image, timeoutMs);
  return blobToPngBlob(srcBlob);
}

/**
 * Copy a single full-resolution room image directly to system clipboard as PNG.
 * Accepts an optional preloadedPngPromise so Safari/Chrome keep user-gesture activation.
 */
export async function copySingleImageToClipboard(image, preloadedPngPromise = null) {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('Trình duyệt hiện tại không hỗ trợ copy ảnh trực tiếp vào clipboard');
  }

  const pngPromise = preloadedPngPromise || imageToPngBlob(image);

  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': pngPromise,
      }),
    ]);
    return;
  } catch {
    const resolvedBlob = await pngPromise;
    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': resolvedBlob,
      }),
    ]);
  }
}

export const copyImageToClipboard = copySingleImageToClipboard;

/**
 * Copy clean plain-text Zalo message to system clipboard, with textarea fallback.
 */
export async function copyZaloTextToClipboard(messageText) {
  const text = String(messageText || '');
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return { copied: true, method: 'clipboard' };
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    try {
      const ok = document.execCommand('copy');
      if (ok) return { copied: true, method: 'execCommand' };
    } finally {
      document.body.removeChild(textarea);
    }
  }

  throw new Error('Trình duyệt không hỗ trợ ghi chữ vào clipboard');
}

const PHOTO_GRID_WIDTH = 1440;
const PHOTO_GRID_PAD = 12;
const PHOTO_GRID_GAP = 10;
const PHOTO_GRID_MAX_TILES = 9;

function makeRowRects(cols, y, h) {
  const totalGaps = Math.max(0, cols - 1) * PHOTO_GRID_GAP;
  const usableW = PHOTO_GRID_WIDTH - PHOTO_GRID_PAD * 2 - totalGaps;
  if (cols === 2) {
    const w = Math.floor(usableW / 2); // 703
    return [
      { x: PHOTO_GRID_PAD, y, w, h },
      { x: PHOTO_GRID_PAD + w + PHOTO_GRID_GAP, y, w: usableW - w, h },
    ];
  }
  if (cols === 3) {
    const base = Math.floor(usableW / 3); // 465
    const extra = usableW - base * 3; // 1
    const w0 = base;
    const w1 = base + extra;
    const w2 = base;
    return [
      { x: PHOTO_GRID_PAD, y, w: w0, h },
      { x: PHOTO_GRID_PAD + w0 + PHOTO_GRID_GAP, y, w: w1, h },
      { x: PHOTO_GRID_PAD + w0 + PHOTO_GRID_GAP + w1 + PHOTO_GRID_GAP, y, w: w2, h },
    ];
  }
  return [{ x: PHOTO_GRID_PAD, y, w: PHOTO_GRID_WIDTH - PHOTO_GRID_PAD * 2, h }];
}

/**
 * Compute photo-only grid tile geometry on a 1440px canvas (zero empty slots, up to 9 tiles).
 * Count 1 returns empty rects so the caller emits the full-res uncropped single photo.
 */
export function computePhotoGridLayout(count, totalCount = count) {
  const safeTotal = Math.max(0, Number(totalCount) || 0);
  const renderedCount = Math.min(PHOTO_GRID_MAX_TILES, Math.max(0, Number(count) || 0));
  const overflowCount = Math.max(0, safeTotal - PHOTO_GRID_MAX_TILES);

  if (renderedCount <= 1) {
    return {
      width: 0,
      height: 0,
      rects: [],
      renderedCount,
      overflowCount: 0,
    };
  }

  const W = PHOTO_GRID_WIDTH;
  const P = PHOTO_GRID_PAD;
  const G = PHOTO_GRID_GAP;

  if (renderedCount === 2) {
    return {
      width: W,
      height: 840,
      rects: makeRowRects(2, P, 816),
      renderedCount,
      overflowCount,
    };
  }

  if (renderedCount === 3) {
    const leftW = 780;
    const rightX = P + leftW + G;
    const rightW = W - P - rightX;
    return {
      width: W,
      height: 904,
      rects: [
        { x: P, y: P, w: leftW, h: 880 },
        { x: rightX, y: P, w: rightW, h: 435 },
        { x: rightX, y: P + 435 + G, w: rightW, h: 435 },
      ],
      renderedCount,
      overflowCount,
    };
  }

  if (renderedCount === 4) {
    const h = 543;
    return {
      width: W,
      height: 1120,
      rects: [...makeRowRects(2, P, h), ...makeRowRects(2, P + h + G, h)],
      renderedCount,
      overflowCount,
    };
  }

  if (renderedCount === 5) {
    const h0 = 520;
    const h1 = 440;
    return {
      width: W,
      height: 994,
      rects: [...makeRowRects(2, P, h0), ...makeRowRects(3, P + h0 + G, h1)],
      renderedCount,
      overflowCount,
    };
  }

  if (renderedCount === 6) {
    const h = 473;
    return {
      width: W,
      height: 980,
      rects: [...makeRowRects(3, P, h), ...makeRowRects(3, P + h + G, h)],
      renderedCount,
      overflowCount,
    };
  }

  if (renderedCount === 7) {
    const h = 440;
    return {
      width: W,
      height: 1364,
      rects: [
        ...makeRowRects(3, P, h),
        ...makeRowRects(2, P + h + G, h),
        ...makeRowRects(2, P + (h + G) * 2, h),
      ],
      renderedCount,
      overflowCount,
    };
  }

  if (renderedCount === 8) {
    const h = 440;
    return {
      width: W,
      height: 1364,
      rects: [
        ...makeRowRects(3, P, h),
        ...makeRowRects(3, P + h + G, h),
        ...makeRowRects(2, P + (h + G) * 2, h),
      ],
      renderedCount,
      overflowCount,
    };
  }

  // 9+ tiles: 3x3 grid
  return {
    width: W,
    height: 1384,
    rects: [
      ...makeRowRects(3, P, 447),
      ...makeRowRects(3, P + 447 + G, 446),
      ...makeRowRects(3, P + 447 + G + 446 + G, 447),
    ],
    renderedCount,
    overflowCount,
  };
}

function loadBitmapFromBlob(blob) {
  const objectUrl = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không đọc được ảnh'));
    };
    img.src = objectUrl;
  });
}

function drawCoverTile(ctx, img, rect) {
  const sw = img.naturalWidth || img.width || 1;
  const sh = img.naturalHeight || img.height || 1;
  const srcRatio = sw / sh;
  const dstRatio = rect.w / rect.h;

  let sx = 0;
  let sy = 0;
  let sWidth = sw;
  let sHeight = sh;

  if (srcRatio > dstRatio) {
    sWidth = sh * dstRatio;
    sx = (sw - sWidth) / 2;
  } else if (srcRatio < dstRatio) {
    sHeight = sw / dstRatio;
    sy = (sh - sHeight) / 2;
  }

  ctx.save();
  drawCardRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sWidth, sHeight, rect.x, rect.y, rect.w, rect.h);
  ctx.restore();

  ctx.save();
  drawCardRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();
  ctx.restore();
}

async function renderPhotosGridPngWithMeta(images = [], preloadedBlobs = null) {
  const sourceList = images || [];
  const targets = sourceList.slice(0, PHOTO_GRID_MAX_TILES);
  if (targets.length === 0) {
    throw new Error('Chưa có ảnh phòng nào được chọn');
  }

  const fetched = await Promise.allSettled(
    targets.map(async (img) => {
      const cached = preloadedBlobs?.get(img.id);
      if (cached) {
        try {
          return await cached;
        } catch {
          // Fall through to fresh fetch
        }
      }
      return await fetchImageBlob(img, 9000);
    })
  );

  const blobs = fetched
    .filter((res) => res.status === 'fulfilled' && res.value)
    .map((res) => res.value);

  if (blobs.length === 0) {
    throw new Error('Không tải được ảnh phòng nào để copy');
  }

  if (blobs.length === 1) {
    const singlePng = await blobToPngBlob(blobs[0]);
    return { blob: singlePng, count: 1 };
  }

  const loadedResults = await Promise.allSettled(blobs.map((b) => loadBitmapFromBlob(b)));
  const loaded = loadedResults
    .filter((r) => r.status === 'fulfilled' && r.value)
    .map((r) => r.value);

  try {
    if (loaded.length === 0) {
      throw new Error('Không đọc được ảnh phòng nào để copy');
    }

    if (loaded.length === 1) {
      const singlePng = await blobToPngBlob(blobs[0]);
      return { blob: singlePng, count: 1 };
    }

    const layout = computePhotoGridLayout(loaded.length, sourceList.length);
    const canvas = document.createElement('canvas');
    canvas.width = layout.width;
    canvas.height = layout.height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, layout.width, layout.height);

    layout.rects.forEach((rect, idx) => {
      const entry = loaded[idx];
      if (!entry) return;
      drawCoverTile(ctx, entry.img, rect);

      if (layout.overflowCount > 0 && idx === layout.rects.length - 1) {
        ctx.save();
        drawCardRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 44px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`+${layout.overflowCount} ảnh`, rect.x + rect.w / 2, rect.y + rect.h / 2);
        ctx.restore();
      }
    });

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((outBlob) => {
        if (outBlob) resolve(outBlob);
        else reject(new Error('Không thể ghép ảnh phòng'));
      }, 'image/png');
    });

    return { blob, count: loaded.length };
  } finally {
    loaded.forEach((entry) => {
      if (entry?.objectUrl) URL.revokeObjectURL(entry.objectUrl);
    });
  }
}

/**
 * Render selected room photos into a clean high-res photo-only grid PNG (no text banner).
 */
export async function renderPhotosGridPng(images = [], preloadedBlobs = null) {
  const { blob } = await renderPhotosGridPngWithMeta(images, preloadedBlobs);
  return blob;
}

/**
 * Copy all selected room photos to clipboard as a single crisp PNG (photo-only grid or full-res single).
 * Passes Promise<Blob> synchronously inside ClipboardItem to preserve browser user-gesture activation.
 */
export async function copyAllRoomPhotosToClipboard({ images = [], preloadedBlobs = null }) {
  if (!images || images.length === 0) {
    throw new Error('Chưa chọn ảnh phòng nào để copy');
  }
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('Trình duyệt hiện tại không hỗ trợ copy ảnh trực tiếp vào clipboard');
  }

  const metaPromise = renderPhotosGridPngWithMeta(images, preloadedBlobs);
  const pngPromise = metaPromise.then((res) => res.blob);

  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': pngPromise,
      }),
    ]);
  } catch {
    const resolved = await metaPromise;
    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': resolved.blob,
      }),
    ]);
  }

  const resolvedMeta = await metaPromise;
  return {
    copiedCount: resolvedMeta.count,
    totalSelected: images.length,
  };
}

export async function downloadImagesIndividually(images = [], roomCode = '', onProgress) {
  let downloaded = 0;
  let failed = 0;
  const list = images || [];

  for (let i = 0; i < list.length; i++) {
    try {
      const blob = await fetchImageBlob(list[i], 9000);
      const filename = buildImageDownloadName(list[i]?.roomCode || roomCode, i, blob.type);
      downloadBlobAsFile(blob, filename);
      downloaded++;
    } catch {
      failed++;
    }
    if (typeof onProgress === 'function') {
      onProgress(i + 1, list.length);
    }
    if (i < list.length - 1) {
      await new Promise((r) => setTimeout(r, 180));
    }
  }

  return { downloaded, failed };
}

function drawCardRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCardTextLine(ctx, text, maxWidth) {
  if (!text) return [''];
  const words = String(text).split(/\s+/);
  const out = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) out.push(current);
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        let part = '';
        for (const ch of word) {
          if (ctx.measureText(part + ch).width > maxWidth && part) {
            out.push(part);
            part = ch;
          } else {
            part += ch;
          }
        }
        current = part;
      }
    }
  }
  if (current) out.push(current);
  return out;
}

/**
 * Render a pure, crisp text info card (NO photos embedded) so 1-tap Zalo Share always carries the info alongside individual photos.
 */
export async function renderTextInfoCardBlob({
  messageText,
  rooms = [],
  mimeType = 'image/jpeg',
  quality = 0.95,
}) {
  const W = 1080;
  const PAD = 30;
  const CONTENT_W = W - PAD * 2;
  const HEADER_H = 96;
  const BOX_PAD_X = 30;
  const BOX_PAD_Y = 28;
  const LINE_H = 42;
  const TEXT_W = CONTENT_W - BOX_PAD_X * 2;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  const styledLines = [];

  for (const raw of String(messageText || '').split('\n')) {
    const trimmed = raw.trim();
    if (!trimmed) {
      styledLines.push({ text: '', kind: 'blank' });
      continue;
    }
    const isRoomTitle = /^(\d+\.\s*)?\[[^\]]+\]|^(\d+\.\s+)?(Phòng|Studio|1N1K|2N1K|Chung cư|Nhà|Gác xép|Duplex|Khép kín)/i.test(trimmed);
    const isPriceLine = /^•\s*Giá:/i.test(trimmed);
    const isAlbumLine = /^📸/.test(trimmed);
    mCtx.font =
      isRoomTitle || isPriceLine
        ? '700 28px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif'
        : '400 26px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';

    for (const wLine of wrapCardTextLine(mCtx, trimmed, TEXT_W)) {
      styledLines.push({
        text: wLine,
        kind: isRoomTitle ? 'title' : isPriceLine ? 'price' : isAlbumLine ? 'link' : 'body',
      });
    }
  }

  const boxTop = HEADER_H + 24;
  const maxLines = Math.floor((2400 - boxTop - PAD - BOX_PAD_Y * 2) / LINE_H);
  const displayLines = styledLines.slice(0, Math.max(4, maxLines));
  const textBoxH = Math.max(220, BOX_PAD_Y * 2 + Math.max(1, displayLines.length) * LINE_H);
  const H = Math.min(2400, Math.max(380, boxTop + textBoxH + PAD));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#0D6E6E';
  ctx.fillRect(0, 0, W, HEADER_H);

  const firstRoom = rooms[0] || {};
  const headerTitle =
    rooms.length > 1
      ? `Thông tin ${rooms.length} phòng gợi ý tại Hà Nội`
      : `${firstRoom.code ? `[${firstRoom.code}] ` : ''}${firstRoom.street ? `${firstRoom.street}, ` : ''}${firstRoom.district || 'Hà Nội'}`;
  const headerSub =
    rooms.length === 1 && firstRoom.price
      ? `Giá: ${formatPrice(firstRoom.price)}/tháng${firstRoom.area_m2 ? ` • ${firstRoom.area_m2}m²` : ''} • Xem ảnh gốc ở các ảnh tiếp theo`
      : 'Chi tiết phòng trọ • Xem ảnh thực tế ở các ảnh tiếp theo';

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(headerTitle.slice(0, 56), PAD, 44);

  ctx.fillStyle = '#CCFBF1';
  ctx.font = '500 21px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(headerSub, PAD, 76);

  ctx.save();
  drawCardRect(ctx, PAD, boxTop, CONTENT_W, textBoxH, 16);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();
  ctx.restore();

  let cursorY = boxTop + BOX_PAD_Y + 28;
  for (const item of displayLines) {
    if (item.kind === 'blank') {
      cursorY += LINE_H * 0.6;
      continue;
    }
    if (item.kind === 'title') {
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 28px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
    } else if (item.kind === 'price') {
      ctx.fillStyle = '#0D6E6E';
      ctx.font = '700 28px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
    } else if (item.kind === 'link') {
      ctx.fillStyle = '#0369A1';
      ctx.font = '600 24px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
    } else {
      ctx.fillStyle = '#1E293B';
      ctx.font = '400 26px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
    }
    ctx.fillText(item.text, PAD + BOX_PAD_X, cursorY);
    cursorY += LINE_H;
  }

  return await new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Không thể tạo thẻ thông tin chữ'));
      },
      mimeType,
      quality
    );
  });
}

export async function renderTextInfoCardPng({ messageText, rooms = [] }) {
  return renderTextInfoCardBlob({ messageText, rooms, mimeType: 'image/png', quality: 1 });
}

export async function shareMessageAndImagesNative({
  messageText,
  rooms = [],
  images = [],
  preloadedBlobs = null,
  preloadedFiles = null,
  preloadedTextCardFile = null,
  includeTextCardImage = true,
  title = 'Thông tin phòng trọ',
}) {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    throw new Error('Thiết bị không hỗ trợ chia sẻ trực tiếp');
  }

  const targetImgs = (images || []).slice(0, 12);
  const allPhotosPreloaded =
    Boolean(preloadedFiles) &&
    targetImgs.every((img) => typeof File !== 'undefined' && preloadedFiles.get?.(img.id) instanceof File);
  const textCardReady =
    !includeTextCardImage ||
    (typeof File !== 'undefined' && preloadedTextCardFile instanceof File);

  let files = [];
  let includedTextCard = false;

  if (allPhotosPreloaded && textCardReady) {
    // Synchronous fast path: zero awaits before navigator.share preserves Safari/iOS user gesture
    if (includeTextCardImage && preloadedTextCardFile) {
      files.push(preloadedTextCardFile);
      includedTextCard = true;
    }
    targetImgs.forEach((img) => {
      files.push(preloadedFiles.get(img.id));
    });
  } else {
    const [textCardResult, photoResults] = await Promise.all([
      includeTextCardImage
        ? textCardReady && preloadedTextCardFile
          ? Promise.resolve(preloadedTextCardFile)
          : renderTextInfoCardBlob({ messageText, rooms, mimeType: 'image/jpeg', quality: 0.95 }).catch(
              () => null
            )
        : Promise.resolve(null),
      Promise.allSettled(
        targetImgs.map(async (img) => {
          const readyFile = preloadedFiles?.get?.(img.id);
          if (typeof File !== 'undefined' && readyFile instanceof File) {
            return readyFile;
          }
          const cached = preloadedBlobs?.get?.(img.id);
          if (cached) {
            try {
              return await cached;
            } catch {
              // fallback to fresh fetch
            }
          }
          return await fetchImageBlob(img);
        })
      ),
    ]);

    if (textCardResult) {
      if (typeof File !== 'undefined' && textCardResult instanceof File) {
        files.push(textCardResult);
      } else {
        const cardType = textCardResult.type || 'image/jpeg';
        const cardExt = cardType.includes('png') ? 'png' : 'jpg';
        files.push(new File([textCardResult], `00-thong-tin-phong.${cardExt}`, { type: cardType }));
      }
      includedTextCard = true;
    }

    photoResults.forEach((res, idx) => {
      if (res.status === 'fulfilled' && res.value) {
        if (typeof File !== 'undefined' && res.value instanceof File) {
          files.push(res.value);
        } else {
          const mime = res.value.type || 'image/jpeg';
          const filename = buildImageDownloadName(targetImgs[idx]?.roomCode || '', idx, mime);
          files.push(new File([res.value], filename, { type: mime }));
        }
      }
    });
  }

  if (files.length > 9 && typeof navigator.canShare === 'function' && !navigator.canShare({ files })) {
    files = files.slice(0, 9);
  }

  let photoCount = Math.max(0, files.length - (includedTextCard ? 1 : 0));
  let shared = false;

  if (files.length > 0) {
    const canShareTextAndFiles =
      typeof navigator.canShare !== 'function' ||
      navigator.canShare({ title, text: messageText, files });

    if (canShareTextAndFiles) {
      try {
        await navigator.share({ title, text: messageText, files });
        shared = true;
      } catch (err) {
        if (err?.name === 'AbortError' || err?.name === 'NotAllowedError') {
          throw err;
        }
        // Fall back to files-only share below (browsers/OS that disallow text+files together)
      }
    }

    if (!shared) {
      const canShareFilesOnly =
        typeof navigator.canShare !== 'function' || navigator.canShare({ files });
      if (canShareFilesOnly) {
        try {
          await navigator.share({ files });
          shared = true;
        } catch (err) {
          if (err?.name === 'AbortError' || err?.name === 'NotAllowedError') {
            throw err;
          }
        }
      }
    }
  }

  if (!shared) {
    await navigator.share({ title, text: messageText });
    if (navigator.clipboard?.writeText && messageText) {
      navigator.clipboard.writeText(String(messageText)).catch(() => {});
    }
    return { sharedFiles: 0, photoCount: 0, includedTextCard: false };
  }

  // Copy plain text AFTER share resolves so clipboard call never consumes user-gesture activation
  if (navigator.clipboard?.writeText && messageText) {
    navigator.clipboard.writeText(String(messageText)).catch(() => {});
  }

  return { sharedFiles: files.length, photoCount, includedTextCard };
}

/**
 * Probe the local Sale Trọ daemon on 127.0.0.1:3000 (or same-origin on localhost)
 * to check if native multi-file OS clipboard copying is available. Never throws.
 */
export async function probeLocalClipboardBridge(timeoutMs = 900) {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return { available: false, baseUrl: '', platform: '' };
  }

  const isLocalHost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const baseUrl = isLocalHost ? '' : 'http://127.0.0.1:3000';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`${baseUrl}/api/clipboard/status`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!resp.ok) {
      return { available: false, baseUrl: '', platform: '' };
    }
    const data = await resp.json().catch(() => null);
    if (data?.ok && data?.supported) {
      return { available: true, baseUrl, platform: data.platform || '' };
    }
  } catch {
    // Local daemon unreachable
  } finally {
    clearTimeout(timer);
  }

  return { available: false, baseUrl: '', platform: '' };
}

/**
 * Copy multiple separate full-resolution image files to OS clipboard via the local Sale Trọ bridge.
 */
export async function copyMultipleImagesViaLocalBridge(
  images = [],
  baseUrl = 'http://127.0.0.1:3000',
  timeoutMs = 25000
) {
  if (!Array.isArray(images) || images.length === 0) {
    throw new Error('Chưa chọn ảnh phòng nào để copy');
  }

  const payload = images.slice(0, 20).map((img) => ({
    id: img.id,
    drive_file_id: img.drive_file_id || '',
    url: img.url || '',
    filename: img.filename || '',
    room_id: img.room_id || null,
    roomCode: img.roomCode || '',
  }));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`${baseUrl}/api/clipboard/copy-images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ images: payload }),
      signal: controller.signal,
    });
    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data?.ok) {
      throw new Error(data?.error || `HTTP ${resp.status}`);
    }
    return {
      copiedCount: data.count,
      failedCount: data.failed || 0,
      files: data.files || [],
    };
  } finally {
    clearTimeout(timer);
  }
}

export function downloadBlobAsFile(blob, filename = 'phong-tro-anh.png') {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
