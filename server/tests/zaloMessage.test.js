import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildImageDownloadName,
  buildZaloMessage,
  buildZaloRichHtml,
  getImageFetchUrl,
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
