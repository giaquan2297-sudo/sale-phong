import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildImageDownloadName,
  buildZaloMessage,
  buildZaloRichHtml,
  computePhotoGridLayout,
  getImageFetchUrl,
  shareMessageAndImagesNative,
} from '../../web/src/utils/zaloMessage.js';

test('buildZaloMessage never leaks private address, private_note, or landlord phone', () => {
  const rooms = [
    {
      id: 101,
      code: 'P301',
      room_type: 'Studio',
      street: 'Ngõ 83 Tân Triều Mới',
      district: 'Thanh Trì',
      address: 'SỐ NHÀ BÍ MẬT 91 NGÁCH 99',
      private_note: 'CHỦ NHÀ KHÓ TÍNH KHÔNG GIẢM GIÁ',
      landlord_phone: '0987654321',
      landlord_zalo: '0987654321',
      price: 3700000,
      deposit: 3700000,
      area_m2: 28,
      electric_price: '3.8k/số',
      water_price: '100k/người',
      amenities: 'Điều hoà, nóng lạnh, tủ lạnh',
      description: 'Phòng thoáng mát, ban công rộng',
    },
  ];

  const msg = buildZaloMessage(
    rooms,
    { zalo_greeting: 'Chào bạn:', zalo_signature: 'Liên hệ xem phòng nhé!' },
    { includePhotoLink: true, albumUrl: 'https://sale-tro-hanoi.pages.dev/share/abc123' }
  );

  assert.ok(msg.includes('[P301] Studio — Ngõ 83 Tân Triều Mới, Thanh Trì'));
  assert.ok(msg.includes('Giá: 3,7 tr'));
  assert.ok(msg.includes('https://sale-tro-hanoi.pages.dev/share/abc123'));
  assert.ok(!msg.includes('SỐ NHÀ BÍ MẬT'));
  assert.ok(!msg.includes('KHÓ TÍNH'));
  assert.ok(!msg.includes('0987654321'));
});

test('buildZaloMessage omits albumUrl when includePhotoLink is false', () => {
  const msg = buildZaloMessage(
    [{ id: 1, code: '201', street: 'Quan Hoa', district: 'Cầu Giấy', price: 3500000 }],
    {},
    { includePhotoLink: false, albumUrl: 'https://sale-tro-hanoi.pages.dev/share/xyz' }
  );
  assert.ok(!msg.includes('https://sale-tro-hanoi.pages.dev/share/xyz'));
});

test('buildZaloRichHtml safely escapes HTML and renders absolute image URLs', () => {
  const html = buildZaloRichHtml(
    'Phòng <script>alert(1)</script> đẹp',
    [{ id: 55, remote_url: 'https://lh3.googleusercontent.com/d/abc', url: 'https://lh3.googleusercontent.com/d/abc' }],
    'https://sale-tro-hanoi.pages.dev'
  );
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('src="https://sale-tro-hanoi.pages.dev/api/images/55/proxy"'));
});

test('getImageFetchUrl routes Drive images via /api/drive-image, remote DB images via /api/images/proxy, and local images via url', () => {
  assert.equal(
    getImageFetchUrl({
      id: '-700150-d-0',
      drive_file_id: '1zYnDbQwXFoWQjXD_gfTeFYizDdQr_jQO',
      url: 'https://lh3.googleusercontent.com/d/1zYnDbQwXFoWQjXD_gfTeFYizDdQr_jQO=w1000',
    }),
    '/api/drive-image?id=1zYnDbQwXFoWQjXD_gfTeFYizDdQr_jQO'
  );
  assert.equal(
    getImageFetchUrl({ id: 21345, filename: '', url: 'https://lh3.googleusercontent.com/d/1zYnDbQwXFoWQjXD_gfTeFYizDdQr_jQO=w1000' }),
    '/api/drive-image?id=1zYnDbQwXFoWQjXD_gfTeFYizDdQr_jQO'
  );
  assert.equal(
    getImageFetchUrl({ id: 21345, filename: '', url: 'https://example.com/other.jpg' }),
    '/api/images/21345/proxy'
  );
  assert.equal(
    getImageFetchUrl({ id: 9, room_id: 1, filename: 'photo-1.jpg', url: '/images/1/photo-1.jpg' }),
    '/images/1/photo-1.jpg'
  );
});

test('buildImageDownloadName creates clean numbered filenames per room code and mime type', () => {
  assert.equal(buildImageDownloadName('P201', 0, 'image/jpeg'), 'phong-P201-anh-1.jpg');
  assert.equal(buildImageDownloadName('A 302/T3', 2, 'image/png'), 'phong-A-302-T3-anh-3.png');
  assert.equal(buildImageDownloadName('', 1, 'image/webp'), 'phong-anh-2.webp');
});

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

test('computePhotoGridLayout handles 1..12 photos cleanly within canvas bounds and zero overlap', () => {
  const single = computePhotoGridLayout(1, 1);
  assert.equal(single.renderedCount, 1);
  assert.equal(single.overflowCount, 0);
  assert.deepEqual(single.rects, []);

  for (const count of [2, 3, 4, 5, 6, 7, 8, 9]) {
    const layout = computePhotoGridLayout(count, count);
    assert.equal(layout.width, 1440);
    assert.ok(layout.height > 0, `height should be positive for count=${count}`);
    assert.equal(layout.renderedCount, count);
    assert.equal(layout.overflowCount, 0);
    assert.equal(layout.rects.length, count, `rects.length should equal count=${count}`);

    for (const r of layout.rects) {
      assert.ok(r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0);
      assert.ok(r.x + r.w <= layout.width, `right edge fits for count=${count}`);
      assert.ok(r.y + r.h <= layout.height, `bottom edge fits for count=${count}`);
    }

    for (let i = 0; i < layout.rects.length; i++) {
      for (let j = i + 1; j < layout.rects.length; j++) {
        assert.equal(
          rectsOverlap(layout.rects[i], layout.rects[j]),
          false,
          `tiles ${i} and ${j} must not overlap for count=${count}`
        );
      }
    }
  }

  const twelve = computePhotoGridLayout(9, 12);
  assert.equal(twelve.renderedCount, 9);
  assert.equal(twelve.overflowCount, 3);
  assert.equal(twelve.rects.length, 9);
});

async function withMockedNavigator(mockNav, fn) {
  const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: mockNav,
  });
  try {
    return await fn();
  } finally {
    if (prevDesc) {
      Object.defineProperty(globalThis, 'navigator', prevDesc);
    } else {
      delete globalThis.navigator;
    }
  }
}

test('shareMessageAndImagesNative sends text card + all photos + text in 1 call via preloaded fast path', async () => {
  const shareCalls = [];
  const clipboardWrites = [];
  const images = [
    { id: 1, url: 'https://example.com/1.jpg', roomCode: 'P301' },
    { id: 2, url: 'https://example.com/2.jpg', roomCode: 'P301' },
    { id: 3, url: 'https://example.com/3.jpg', roomCode: 'P301' },
  ];
  const preloadedFiles = new Map(
    images.map((img, i) => [img.id, new File([`img-${i}`], `phong-P301-anh-${i + 1}.jpg`, { type: 'image/jpeg' })])
  );
  const preloadedTextCardFile = new File(['card'], '00-thong-tin-phong.jpg', { type: 'image/jpeg' });

  await withMockedNavigator(
    {
      canShare: () => true,
      share: async (payload) => {
        shareCalls.push(payload);
      },
      clipboard: {
        writeText: async (txt) => {
          clipboardWrites.push(txt);
        },
      },
    },
    async () => {
      const res = await shareMessageAndImagesNative({
        messageText: '[P301] Studio — Đại La',
        images,
        preloadedFiles,
        preloadedTextCardFile,
        includeTextCardImage: true,
        title: 'Gửi phòng P301',
      });
      assert.equal(res.sharedFiles, 4);
      assert.equal(res.photoCount, 3);
      assert.equal(res.includedTextCard, true);
      assert.equal(shareCalls.length, 1);
      assert.equal(shareCalls[0].text, '[P301] Studio — Đại La');
      assert.deepEqual(
        shareCalls[0].files.map((f) => f.name),
        ['00-thong-tin-phong.jpg', 'phong-P301-anh-1.jpg', 'phong-P301-anh-2.jpg', 'phong-P301-anh-3.jpg']
      );
      assert.deepEqual(clipboardWrites, ['[P301] Studio — Đại La']);
    }
  );
});

test('shareMessageAndImagesNative falls back to files-only share when text+files is rejected', async () => {
  const shareCalls = [];
  const images = [{ id: 1, url: 'https://example.com/1.jpg', roomCode: 'P101' }];
  const preloadedFiles = new Map([[1, new File(['a'], 'phong-P101-anh-1.jpg', { type: 'image/jpeg' })]]);
  const preloadedTextCardFile = new File(['card'], '00-thong-tin-phong.jpg', { type: 'image/jpeg' });

  await withMockedNavigator(
    {
      canShare: (data) => Boolean(data?.files) && !data?.text,
      share: async (payload) => {
        shareCalls.push(payload);
      },
    },
    async () => {
      const res = await shareMessageAndImagesNative({
        messageText: 'Thông tin phòng',
        images,
        preloadedFiles,
        preloadedTextCardFile,
        includeTextCardImage: true,
      });
      assert.equal(res.sharedFiles, 2);
      assert.equal(res.includedTextCard, true);
      assert.equal(shareCalls.length, 1);
      assert.equal(shareCalls[0].text, undefined);
      assert.equal(shareCalls[0].files.length, 2);
    }
  );
});

test('shareMessageAndImagesNative caps to 9 files when browser limits share batch size', async () => {
  const shareCalls = [];
  const images = Array.from({ length: 11 }, (_, i) => ({ id: i + 1, roomCode: 'P202' }));
  const preloadedFiles = new Map(
    images.map((img, i) => [img.id, new File(['x'], `phong-P202-anh-${i + 1}.jpg`, { type: 'image/jpeg' })])
  );
  const preloadedTextCardFile = new File(['card'], '00-thong-tin-phong.jpg', { type: 'image/jpeg' });

  await withMockedNavigator(
    {
      canShare: (data) => Array.isArray(data?.files) && data.files.length <= 9,
      share: async (payload) => {
        shareCalls.push(payload);
      },
    },
    async () => {
      const res = await shareMessageAndImagesNative({
        messageText: 'Room info',
        images,
        preloadedFiles,
        preloadedTextCardFile,
        includeTextCardImage: true,
      });
      assert.equal(res.sharedFiles, 9);
      assert.equal(res.photoCount, 8);
      assert.equal(res.includedTextCard, true);
      assert.equal(shareCalls[0].files[0].name, '00-thong-tin-phong.jpg');
      assert.equal(shareCalls[0].files.length, 9);
    }
  );
});

test('shareMessageAndImagesNative omits text card when includeTextCardImage is false', async () => {
  const shareCalls = [];
  const images = [
    { id: 10, roomCode: '305' },
    { id: 11, roomCode: '305' },
  ];
  const preloadedFiles = new Map(
    images.map((img, i) => [img.id, new File(['p'], `phong-305-anh-${i + 1}.jpg`, { type: 'image/jpeg' })])
  );
  const preloadedTextCardFile = new File(['card'], '00-thong-tin-phong.jpg', { type: 'image/jpeg' });

  await withMockedNavigator(
    {
      canShare: () => true,
      share: async (payload) => {
        shareCalls.push(payload);
      },
    },
    async () => {
      const res = await shareMessageAndImagesNative({
        messageText: 'Chỉ gửi ảnh',
        images,
        preloadedFiles,
        preloadedTextCardFile,
        includeTextCardImage: false,
      });
      assert.equal(res.sharedFiles, 2);
      assert.equal(res.photoCount, 2);
      assert.equal(res.includedTextCard, false);
      assert.deepEqual(
        shareCalls[0].files.map((f) => f.name),
        ['phong-305-anh-1.jpg', 'phong-305-anh-2.jpg']
      );
    }
  );
});
