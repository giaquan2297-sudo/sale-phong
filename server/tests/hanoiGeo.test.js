import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HANOI_LANDMARKS,
  buildGoogleMapsUrl,
  formatDistanceLabel,
  formatShortPrice,
  groupRoomsIntoBuildings,
  haversineKm,
  normalizeVi,
  parseCoordinateOrGoogleMapsInput,
  resolveRoomCoordinates,
  searchLocalHanoiPlaces,
} from '../../web/src/utils/hanoiGeo.js';

test('normalizeVi strips Vietnamese diacritics including đ/Đ', () => {
  assert.equal(normalizeVi('Số 91 ngõ 83 Tân Triều Mới, Thanh Trì'), 'so 91 ngo 83 tan trieu moi thanh tri');
  assert.equal(normalizeVi('Đỗ Đức Dục - Đống Đa'), 'do duc duc dong da');
});

test('resolveRoomCoordinates prioritizes exact pinned lat/lng', () => {
  const res = resolveRoomCoordinates({
    id: 1,
    district: 'Cầu Giấy',
    street: 'Quan Hoa',
    lat: 21.0355,
    lng: 105.8015,
  });
  assert.equal(res.precision, 'exact');
  assert.equal(res.lat, 21.0355);
  assert.equal(res.lng, 105.8015);
});

test('resolveRoomCoordinates disambiguates duplicate street names by district', () => {
  const hbt = resolveRoomCoordinates({
    id: 10,
    district: 'Hai Bà Trưng',
    street: '359 Minh Khai',
    address: '359 Minh Khai',
  });
  const btl = resolveRoomCoordinates({
    id: 11,
    district: 'Bắc Từ Liêm',
    street: 'Ngõ 10 Minh Khai',
    address: 'Ngõ 10 Minh Khai',
  });
  assert.equal(hbt.precision, 'street');
  assert.equal(btl.precision, 'street');
  const distKm = haversineKm(hbt.lat, hbt.lng, btl.lat, btl.lng);
  assert.ok(distKm > 10, `Expected Hai Bà Trưng and Bắc Từ Liêm Minh Khai to be >10km apart, got ${distKm}`);

  const tx = resolveRoomCoordinates({
    id: 12,
    district: 'Thanh Xuân',
    street: '148 Lê Trọng Tấn',
    address: '148 Lê Trọng Tấn',
  });
  const hd = resolveRoomCoordinates({
    id: 13,
    district: 'Hà Đông',
    street: 'KĐT Geleximco Lê Trọng Tấn',
    address: 'KĐT Geleximco Lê Trọng Tấn',
  });
  assert.equal(tx.precision, 'street');
  assert.equal(hd.precision, 'street');
  assert.ok(haversineKm(tx.lat, tx.lng, hd.lat, hd.lng) > 5);
});

test('resolveRoomCoordinates matches longest street pattern first and falls back to district', () => {
  const dcHa = resolveRoomCoordinates({
    id: 20,
    district: 'Hoàng Mai',
    street: 'Số 5 Ngõ 99/54 Định Công Hạ',
  });
  assert.equal(dcHa.precision, 'street');
  assert.equal(dcHa.matchedPlace, 'Định Công Hạ');

  const fallback = resolveRoomCoordinates({
    id: 21,
    district: 'Long Biên',
    street: 'Ngõ nhỏ không có trong danh sách 999',
  });
  assert.equal(fallback.precision, 'district');
  assert.equal(fallback.matchedPlace, 'Long Biên');
});

test('haversineKm accurately computes distance between Hanoi landmarks', () => {
  const hust = HANOI_LANDMARKS.find((l) => l.id === 'dh-bach-khoa');
  const hoanKiem = HANOI_LANDMARKS.find((l) => l.id === 'ho-hoan-kiem');
  assert.ok(hust && hoanKiem);
  const km = haversineKm(hust.lat, hust.lng, hoanKiem.lat, hoanKiem.lng);
  assert.ok(km > 2.0 && km < 3.5, `Expected ~2.8km, got ${km}`);
});

test('groupRoomsIntoBuildings aggregates rooms sharing address and district', () => {
  const rooms = [
    { id: 1, code: 'P201', address: 'Số 91 ngõ 83 Tân Triều Mới', district: 'Thanh Trì', price: 3700000, status: 'trong' },
    { id: 2, code: 'P301', address: 'Số 91 ngõ 83 Tân Triều Mới', district: 'Thanh Trì', price: 3200000, status: 'sap_trong' },
    { id: 3, code: 'P101', address: 'Số 10 Đỗ Đức Dục', district: 'Nam Từ Liêm', price: 4500000, status: 'da_coc' },
  ];
  const buildings = groupRoomsIntoBuildings(rooms);
  assert.equal(buildings.length, 2);
  const tanTrieu = buildings.find((b) => b.district === 'Thanh Trì');
  assert.equal(tanTrieu.roomCount, 2);
  assert.equal(tanTrieu.availableCount, 2);
  assert.equal(tanTrieu.minPrice, 3200000);
  assert.equal(tanTrieu.maxPrice, 3700000);
  assert.equal(tanTrieu.bestStatus, 'trong');
});

test('buildGoogleMapsUrl and formatShortPrice format cleanly', () => {
  assert.equal(formatShortPrice(3500000), '3.5tr');
  assert.equal(formatShortPrice(4000000), '4tr');
  assert.equal(formatShortPrice(0), 'Thỏa thuận');

  const exactUrl = buildGoogleMapsUrl({ lat: 21.0285, lng: 105.8542, precision: 'exact' });
  assert.equal(exactUrl, 'https://www.google.com/maps/search/?api=1&query=21.0285,105.8542');

  const streetUrl = buildGoogleMapsUrl({
    street: 'Số 91 ngõ 83 Tân Triều Mới',
    district: 'Thanh Trì',
    lat: 20.97,
    lng: 105.79,
    precision: 'street',
  });
  assert.ok(streetUrl.startsWith('https://www.google.com/maps/search/?api=1&query='));
  assert.ok(streetUrl.includes('Thanh%20Tr%C3%AC'));
});

test('parseCoordinateOrGoogleMapsInput parses raw coords and Google Maps URLs inside Hanoi', () => {
  const plain = parseCoordinateOrGoogleMapsInput('21.0365, 105.7834');
  assert.ok(plain);
  assert.equal(plain.lat, 21.0365);
  assert.equal(plain.lng, 105.7834);

  const gmapAt = parseCoordinateOrGoogleMapsInput('https://www.google.com/maps/place/Keangnam/@21.0169,105.7839,17z');
  assert.ok(gmapAt);
  assert.equal(gmapAt.lat, 21.0169);
  assert.equal(gmapAt.lng, 105.7839);

  const outOfHanoi = parseCoordinateOrGoogleMapsInput('10.7769, 106.7009');
  assert.equal(outOfHanoi, null);
});

test('searchLocalHanoiPlaces and formatDistanceLabel work accurately', () => {
  const hits = searchLocalHanoiPlaces('Bach Khoa');
  assert.ok(hits.some((h) => h.name.includes('Bách Khoa')));

  const streetHits = searchLocalHanoiPlaces('Xuan Thuy');
  assert.ok(streetHits.some((h) => h.category === 'street' && h.name.includes('Xuân Thủy')));

  assert.equal(formatDistanceLabel(0.35), '350 m');
  assert.equal(formatDistanceLabel(2.34), '2.3 km');
});
