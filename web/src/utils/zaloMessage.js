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
  if (image.id) {
    return `/api/images/${image.id}/proxy`;
  }
  return image.url || '';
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
    .slice(0, 9)
    .map((img, idx) => {
      const src = toAbsoluteUrl(getImageFetchUrl(img), origin);
      if (!src) return '';
      return `<img src="${escapeHtml(src)}" alt="Ảnh phòng ${idx + 1}" style="max-width:480px;border-radius:8px;margin:4px 6px 4px 0;display:inline-block;" />`;
    })
    .filter(Boolean)
    .join('');

  return `<div style="font-family:sans-serif;font-size:14px;line-height:1.5;color:#0f172a;">${paragraphs}${imgTags ? `<div style="margin-top:8px;">${imgTags}</div>` : ''}</div>`;
}

async function fetchImageElement(image, timeoutMs = 7000) {
  const url = getImageFetchUrl(image);
  if (!url) throw new Error('Thiếu URL ảnh');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      const el = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Không decode được ảnh'));
        img.src = objectUrl;
      });
      return { el, blob, objectUrl };
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw err;
    }
  } finally {
    clearTimeout(timer);
  }
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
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

function drawCoverImage(ctx, img, x, y, w, h, radius = 12) {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.max(w / iw, h / ih);
  const drawW = iw * scale;
  const drawH = ih * scale;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x, y, w, h);
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

function wrapCanvasLine(ctx, text, maxWidth) {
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
        // Hard-break ultra-long tokens (URLs)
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
 * Render a clean 1080px composite PNG card containing up to 6 room photos + tenant-safe info.
 */
export async function renderZaloCompositeCard({ messageText, rooms = [], images = [] }) {
  const targetImages = (images || []).slice(0, 6);
  const settled = await Promise.allSettled(targetImages.map((img) => fetchImageElement(img)));
  const loaded = settled
    .filter((s) => s.status === 'fulfilled')
    .map((s) => s.value);

  try {
    const W = 1080;
    const PADDING = 28;
    const CONTENT_W = W - PADDING * 2;
    const GAP = 14;
    const HEADER_H = 88;
    const LINE_H = 34;

    // Pre-calculate wrapped text lines
    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    const BOX_PAD_X = 28;
    const BOX_PAD_Y = 24;
    const TEXT_W = CONTENT_W - BOX_PAD_X * 2;

    const styledLines = [];
    const rawLines = String(messageText || '').split('\n');
    for (const raw of rawLines) {
      const trimmed = raw.trim();
      if (!trimmed) {
        styledLines.push({ text: '', kind: 'blank' });
        continue;
      }
      const isRoomTitle = /^(\d+\.\s*)?\[[^\]]+\]|^(\d+\.\s+)?(Phòng|Studio|1N1K|2N1K|Chung cư|Nhà|Gác xép|Duplex|Khép kín)/i.test(trimmed);
      const isPriceLine = /^•\s*Giá:/i.test(trimmed);
      const isAlbumLine = /^📸/.test(trimmed);
      mCtx.font = isRoomTitle || isPriceLine
        ? '700 24px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif'
        : '400 23px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
      const wrapped = wrapCanvasLine(mCtx, trimmed, TEXT_W);
      for (const wLine of wrapped) {
        styledLines.push({
          text: wLine,
          kind: isRoomTitle ? 'title' : isPriceLine ? 'price' : isAlbumLine ? 'link' : 'body',
        });
      }
    }

    // Photo grid geometry
    const count = loaded.length;
    let photoGridH = 0;
    const rects = [];
    const gridTop = HEADER_H + PADDING;

    if (count === 1) {
      photoGridH = 560;
      rects.push([PADDING, gridTop, CONTENT_W, 560]);
    } else if (count === 2) {
      const colW = (CONTENT_W - GAP) / 2;
      photoGridH = 400;
      rects.push([PADDING, gridTop, colW, 400]);
      rects.push([PADDING + colW + GAP, gridTop, colW, 400]);
    } else if (count === 3) {
      const leftW = Math.round(CONTENT_W * 0.62);
      const rightW = CONTENT_W - leftW - GAP;
      const rightH = (440 - GAP) / 2;
      photoGridH = 440;
      rects.push([PADDING, gridTop, leftW, 440]);
      rects.push([PADDING + leftW + GAP, gridTop, rightW, rightH]);
      rects.push([PADDING + leftW + GAP, gridTop + rightH + GAP, rightW, rightH]);
    } else if (count === 4) {
      const colW = (CONTENT_W - GAP) / 2;
      const rowH = 310;
      photoGridH = rowH * 2 + GAP;
      for (let i = 0; i < 4; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        rects.push([PADDING + col * (colW + GAP), gridTop + row * (rowH + GAP), colW, rowH]);
      }
    } else if (count >= 5) {
      const colW = (CONTENT_W - GAP * 2) / 3;
      const rowH = 248;
      photoGridH = rowH * 2 + GAP;
      for (let i = 0; i < Math.min(count, 6); i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        rects.push([PADDING + col * (colW + GAP), gridTop + row * (rowH + GAP), colW, rowH]);
      }
    }

    const boxTop = count > 0 ? gridTop + photoGridH + 22 : gridTop;
    const maxBoxH = 3600 - boxTop - PADDING;
    const maxVisibleLines = Math.max(4, Math.floor((maxBoxH - BOX_PAD_Y * 2) / LINE_H));
    const displayLines = styledLines.slice(0, maxVisibleLines);
    const textBoxH = BOX_PAD_Y * 2 + Math.max(1, displayLines.length) * LINE_H;
    const H = Math.min(3600, boxTop + textBoxH + PADDING);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Header bar
    ctx.fillStyle = '#0D6E6E';
    ctx.fillRect(0, 0, W, HEADER_H);

    const firstRoom = rooms[0] || {};
    const headerTitle =
      rooms.length > 1
        ? `Gợi ý ${rooms.length} phòng phù hợp tại Hà Nội`
        : `${firstRoom.code ? `[${firstRoom.code}] ` : ''}${firstRoom.street ? `${firstRoom.street}, ` : ''}${firstRoom.district || 'Hà Nội'}`;
    const headerSub =
      rooms.length === 1 && firstRoom.price
        ? `${formatPrice(firstRoom.price)}/tháng${firstRoom.area_m2 ? ` • ${firstRoom.area_m2}m²` : ''}`
        : 'Thông tin & ảnh thực tế gửi khách xem';

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 28px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(headerTitle.slice(0, 56), PADDING, 40);

    ctx.fillStyle = '#CCFBF1';
    ctx.font = '500 20px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(headerSub, PADDING, 69);

    // Draw photos
    const extraCount = (images?.length || 0) - rects.length;
    for (let i = 0; i < rects.length && i < loaded.length; i++) {
      const [rx, ry, rw, rh] = rects[i];
      drawCoverImage(ctx, loaded[i].el, rx, ry, rw, rh, 12);
      if (i === rects.length - 1 && extraCount > 0) {
        ctx.save();
        drawRoundedRectPath(ctx, rx, ry, rw, rh, 12);
        ctx.clip();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 34px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`+${extraCount} ảnh`, rx + rw / 2, ry + rh / 2);
        ctx.restore();
      }
    }

    // Text Info Box
    ctx.save();
    drawRoundedRectPath(ctx, PADDING, boxTop, CONTENT_W, textBoxH, 16);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();
    ctx.restore();

    let cursorY = boxTop + BOX_PAD_Y + 24;
    for (const item of displayLines) {
      if (item.kind === 'blank') {
        cursorY += LINE_H * 0.65;
        continue;
      }
      if (item.kind === 'title') {
        ctx.fillStyle = '#0F172A';
        ctx.font = '700 24px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
      } else if (item.kind === 'price') {
        ctx.fillStyle = '#0D6E6E';
        ctx.font = '700 24px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
      } else if (item.kind === 'link') {
        ctx.fillStyle = '#0369A1';
        ctx.font = '600 22px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
      } else {
        ctx.fillStyle = '#334155';
        ctx.font = '400 23px "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
      }
      ctx.fillText(item.text, PADDING + BOX_PAD_X, cursorY);
      cursorY += LINE_H;
    }

    const pngBlob = await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Không thể xuất ảnh gộp'));
      }, 'image/png');
    });

    return pngBlob;
  } finally {
    loaded.forEach((item) => {
      if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
    });
  }
}

/**
 * Copy a single room image directly to system clipboard as PNG so user can paste into Zalo PC.
 */
export async function copyImageToClipboard(image) {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('Trình duyệt hiện tại không hỗ trợ copy ảnh trực tiếp vào clipboard');
  }

  const loaded = await fetchImageElement(image);
  try {
    const pngBlob = await new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      canvas.width = loaded.el.naturalWidth;
      canvas.height = loaded.el.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(loaded.el, 0, 0);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Không thể chuyển ảnh sang clipboard'));
      }, 'image/png');
    });

    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': pngBlob,
      }),
    ]);
  } finally {
    if (loaded.objectUrl) URL.revokeObjectURL(loaded.objectUrl);
  }
}

/**
 * Copy composite image + text (+ HTML) in a single click while preserving browser user-gesture token.
 */
export async function copyMessageAndImagesToClipboard({ getBundle }) {
  const bundlePromise = Promise.resolve().then(() => getBundle());

  if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
    // Pass Promises directly inside ClipboardItem so Safari/Chrome don't drop user activation
    try {
      const item = new ClipboardItem({
        'image/png': bundlePromise.then((b) => b.pngBlob),
        'text/plain': bundlePromise.then((b) => new Blob([b.text], { type: 'text/plain' })),
        'text/html': bundlePromise.then((b) => new Blob([b.html], { type: 'text/html' })),
      });
      await navigator.clipboard.write([item]);
      const b = await bundlePromise;
      return { mode: 'all', ...b };
    } catch {
      const b = await bundlePromise;
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            'image/png': b.pngBlob,
            'text/plain': new Blob([b.text], { type: 'text/plain' }),
          }),
        ]);
        return { mode: 'image_and_text', ...b };
      } catch {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({
              'image/png': b.pngBlob,
            }),
          ]);
          return { mode: 'image_only', ...b };
        } catch {
          // Fallback to plain text below
        }
      }
    }
  }

  const b = await bundlePromise;
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(b.text);
    return { mode: 'text_only', ...b };
  }
  throw new Error('Trình duyệt không cho phép ghi vào clipboard');
}

export async function shareMessageAndImagesNative({ messageText, images = [], title = 'Thông tin phòng trọ' }) {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    throw new Error('Thiết bị không hỗ trợ chia sẻ trực tiếp');
  }

  const settled = await Promise.allSettled((images || []).slice(0, 6).map((img) => fetchImageElement(img)));
  const files = [];
  settled.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      if (res.value.objectUrl) URL.revokeObjectURL(res.value.objectUrl);
      const mime = res.value.blob?.type || 'image/jpeg';
      const ext = mime.includes('png') ? 'png' : 'jpg';
      files.push(new File([res.value.blob], `phong-${idx + 1}.${ext}`, { type: mime }));
    }
  });

  if (files.length > 0 && navigator.canShare?.({ files })) {
    await navigator.share({ title, text: messageText, files });
    return { sharedFiles: files.length };
  }

  await navigator.share({ title, text: messageText });
  return { sharedFiles: 0 };
}

export function downloadBlobAsFile(blob, filename = 'phong-tro-zalo.png') {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
