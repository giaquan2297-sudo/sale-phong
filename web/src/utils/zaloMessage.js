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
 * Copy Zalo text (+ HTML with individual <img> tags, never image/png) so Zalo PC pastes clean text.
 */
export async function copyZaloTextToClipboard(messageText, images = [], origin = '') {
  const text = String(messageText || '');
  if (!navigator.clipboard) {
    throw new Error('Trình duyệt không hỗ trợ ghi vào clipboard');
  }

  if (typeof ClipboardItem !== 'undefined' && images?.length > 0) {
    try {
      const html = buildZaloRichHtml(text, images, origin);
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ]);
      return { withRichHtml: true };
    } catch {
      // Fall back to plain text below
    }
  }

  await navigator.clipboard.writeText(text);
  return { withRichHtml: false };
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
 * Render a pure, crisp PNG text card (NO photos embedded) so Zalo Share always carries the info alongside individual photos.
 */
export async function renderTextInfoCardPng({ messageText, rooms = [] }) {
  const W = 1080;
  const PAD = 30;
  const CONTENT_W = W - PAD * 2;
  const HEADER_H = 92;
  const BOX_PAD_X = 30;
  const BOX_PAD_Y = 26;
  const LINE_H = 38;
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
        ? '700 26px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif'
        : '400 25px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';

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
  ctx.fillText(headerTitle.slice(0, 56), PAD, 42);

  ctx.fillStyle = '#CCFBF1';
  ctx.font = '500 20px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(headerSub, PAD, 73);

  ctx.save();
  drawCardRect(ctx, PAD, boxTop, CONTENT_W, textBoxH, 16);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();
  ctx.restore();

  let cursorY = boxTop + BOX_PAD_Y + 26;
  for (const item of displayLines) {
    if (item.kind === 'blank') {
      cursorY += LINE_H * 0.65;
      continue;
    }
    if (item.kind === 'title') {
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 26px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
    } else if (item.kind === 'price') {
      ctx.fillStyle = '#0D6E6E';
      ctx.font = '700 26px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
    } else if (item.kind === 'link') {
      ctx.fillStyle = '#0369A1';
      ctx.font = '600 23px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
    } else {
      ctx.fillStyle = '#1E293B';
      ctx.font = '400 25px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
    }
    ctx.fillText(item.text, PAD + BOX_PAD_X, cursorY);
    cursorY += LINE_H;
  }

  return await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Không thể tạo thẻ thông tin chữ'));
    }, 'image/png');
  });
}

export async function shareMessageAndImagesNative({
  messageText,
  rooms = [],
  images = [],
  preloadedBlobs = null,
  includeTextCardImage = true,
  title = 'Thông tin phòng trọ',
}) {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    throw new Error('Thiết bị không hỗ trợ chia sẻ trực tiếp');
  }

  // Always copy plain text to clipboard in background so user can also Cmd+V text if desired
  if (navigator.clipboard?.writeText && messageText) {
    navigator.clipboard.writeText(String(messageText)).catch(() => {});
  }

  const photoLimit = includeTextCardImage ? 8 : 9;
  const targetImgs = (images || []).slice(0, photoLimit);

  const [textCardResult, photoResults] = await Promise.all([
    includeTextCardImage
      ? renderTextInfoCardPng({ messageText, rooms }).catch(() => null)
      : Promise.resolve(null),
    Promise.allSettled(
      targetImgs.map(async (img) => {
        const cached = preloadedBlobs?.get(img.id);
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

  const files = [];
  let includedTextCard = false;
  if (textCardResult) {
    files.push(new File([textCardResult], '00-thong-tin-phong.png', { type: 'image/png' }));
    includedTextCard = true;
  }

  let photoCount = 0;
  photoResults.forEach((res, idx) => {
    if (res.status === 'fulfilled' && res.value) {
      const mime = res.value.type || 'image/jpeg';
      const filename = buildImageDownloadName(targetImgs[idx]?.roomCode || '', idx, mime);
      files.push(new File([res.value], filename, { type: mime }));
      photoCount++;
    }
  });

  if (files.length > 0 && navigator.canShare?.({ files })) {
    await navigator.share({ title, text: messageText, files });
    return { sharedFiles: files.length, photoCount, includedTextCard };
  }

  await navigator.share({ title, text: messageText });
  return { sharedFiles: 0, photoCount: 0, includedTextCard: false };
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
