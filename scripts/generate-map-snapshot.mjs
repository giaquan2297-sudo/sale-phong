import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  detectDistrict,
  isHtmlErrorResponse,
  normalizeRoomType,
  normalizeStatus,
  parseAreaM2,
  parseCsvRows,
  parsePrice,
} from '../functions/api/sheetUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT_DIR, 'web', 'public', 'map-snapshot.json');

const SPREADSHEET_ID = '1aSTNoVSR14VCfxjvQYR0KQhZrFWpjDhpWyALbQWIt2Y';

const TABS = [
  { name: 'Nam Từ Liêm', gid: '655775014' },
  { name: 'Cầu Giấy', gid: '1339969775' },
  { name: 'Thanh Xuân', gid: '2048091334' },
  { name: 'Hà Đông', gid: '1044830665' },
  { name: 'Bắc Từ Liêm', gid: '594066619' },
  { name: 'Thanh Trì', gid: '1067333356' },
  { name: 'Đống Đa', gid: '368439826' },
  { name: 'Ba Đình', gid: '2008381539' },
  { name: 'Hoàng Mai', gid: '255629042' },
  { name: 'Tây Hồ', gid: '1700028722' },
  { name: 'Hoài Đức', gid: '1032237737' },
  { name: 'Hai Bà Trưng', gid: '530850921' },
  { name: 'Long Biên', gid: '695338241' },
  { name: 'Hoàn Kiếm', gid: '404010296' },
  { name: 'Chưa xác định', gid: '1880522215' },
];

async function fetchTabCsv(tab, range) {
  const url = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=${tab.gid}&range=${encodeURIComponent(range)}`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 SaleTroSnapshot/1.0' },
  });
  const text = await resp.text();
  if (!resp.ok || isHtmlErrorResponse(resp, text)) {
    throw new Error(`HTTP ${resp.status} khi đọc tab "${tab.name}"`);
  }
  return parseCsvRows(text);
}

async function processTab(tab, tabIndex) {
  const rowsAH = await fetchTabCsv(tab, 'A:H');
  const rooms = [];

  for (let rIdx = 1; rIdx < rowsAH.length; rIdx++) {
    const aj = rowsAH[rIdx] || [];
    const rawStatus = String(aj[0] ?? '').trim();
    const rawAddress = String(aj[1] ?? '').trim();
    const rawCode = String(aj[2] ?? '').trim();
    const rawPrice = String(aj[3] ?? '').trim();
    const rawType = String(aj[4] ?? '').trim();
    const rawArea = String(aj[5] ?? '').trim();
    const rawBuilding = String(aj[6] ?? '').trim();
    const rawDistrict = String(aj[7] ?? '').trim();

    if (!rawAddress && !rawCode && !rawPrice) continue;

    const price = parsePrice(rawPrice);
    if (price < 500000 || price > 200000000) continue;

    let status = normalizeStatus(rawStatus);
    if (!rawStatus && /cuối\s*tháng|sắp\s*trống/i.test(rawCode)) {
      status = 'sap_trong';
    }
    if (status === 'da_thue') continue;

    const sheetRow = rIdx + 1;
    const district =
      tab.name === 'Chưa xác định'
        ? detectDistrict(rawDistrict) || detectDistrict(rawAddress) || detectDistrict(rawBuilding) || 'Chưa xác định'
        : tab.name;

    const code = rawCode.replace(/\s*\n\s*/g, ' ').trim().slice(0, 50) || `P-${sheetRow}`;
    const address = rawAddress.replace(/\s*\n\s*/g, ' ').trim();
    const street =
      rawBuilding && address && !address.toLowerCase().includes(rawBuilding.toLowerCase())
        ? `${rawBuilding} - ${address}`
        : rawBuilding || address || tab.name;

    const area_m2 = parseAreaM2(rawArea);
    const room_type = normalizeRoomType(rawType, '', code);
    const available_from = status === 'trong' || status === 'sap_trong' ? rawStatus.slice(0, 60) : '';
    const sheet_url = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/edit#gid=${tab.gid}&range=${sheetRow}:${sheetRow}`;

    rooms.push({
      id: -((tabIndex + 1) * 100000 + sheetRow),
      code,
      address,
      street,
      district,
      price,
      area_m2: area_m2 ?? null,
      room_type,
      status,
      available_from,
      sheet_url,
    });
  }

  return rooms;
}

async function main() {
  const allRooms = [];
  for (let i = 0; i < TABS.length; i += 4) {
    const batch = TABS.slice(i, i + 4);
    const res = await Promise.all(batch.map((tab, offset) => processTab(tab, i + offset)));
    for (let j = 0; j < batch.length; j++) {
      console.log(`- ${batch[j].name}: ${res[j].length} active rooms`);
      allRooms.push(...res[j]);
    }
  }

  // Sort in priority order (trong -> sap_trong -> da_coc, lowest price first)
  const prio = { trong: 0, sap_trong: 1, da_coc: 2 };
  allRooms.sort((a, b) => (prio[a.status] ?? 9) - (prio[b.status] ?? 9) || a.price - b.price);

  const payload = {
    generated_at: new Date().toISOString(),
    total: allRooms.length,
    items: allRooms,
  };

  await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
  await fs.writeFile(OUT_FILE, JSON.stringify(payload));
  const stat = await fs.stat(OUT_FILE);
  console.log(`Wrote ${allRooms.length} rooms to ${OUT_FILE} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
