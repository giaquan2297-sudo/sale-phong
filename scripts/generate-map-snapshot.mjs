import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import {
  detectDistrict,
  extractDriveFileId,
  extractDriveFolderId,
  extractElectricAndWater,
  extractUtilitiesAndAmenities,
  normalizeRoomType,
  normalizeStatus,
  parseAreaM2,
  parseDeposit,
  parsePrice,
  resolveDriveFolderImages,
} from '../functions/api/sheetUtils.js';

const execFileAsync = promisify(execFile);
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

function extractFormulaUrl(rawCell) {
  if (!rawCell) return '';
  const s = String(rawCell).trim();
  if (!s) return '';
  if (/^=HYPERLINK\(/i.test(s)) {
    const qMatch = s.match(/=HYPERLINK\(\s*"([^"]+)"/i);
    if (qMatch) return qMatch[1];
  }
  const urlMatch = s.match(/https?:\/\/[^\s"'<>]+/i);
  return urlMatch ? urlMatch[0] : '';
}

async function readSheetRange(tabName, range) {
  const { stdout } = await execFileAsync(
    'gsheets',
    ['readonly', 'read', SPREADSHEET_ID, `'${tabName}'!${range}`, '--value-render-option', 'FORMULA', '--json'],
    { maxBuffer: 100 * 1024 * 1024 }
  );
  return JSON.parse(stdout);
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      await fn(cur);
    }
  });
  await Promise.all(workers);
}

async function resolveFolderWithTimeout(folderId, ms = 5500) {
  const url = `https://drive.google.com/drive/folders/${folderId}`;
  return Promise.race([
    resolveDriveFolderImages(url).catch(() => []),
    new Promise((resolve) => setTimeout(() => resolve([]), ms)),
  ]);
}

async function processTab(tab, tabIndex) {
  const [rowsAI, rowsMS] = await Promise.all([
    readSheetRange(tab.name, 'A:I'),
    readSheetRange(tab.name, 'M:S'),
  ]);
  const maxLen = Math.max(rowsAI.length, rowsMS.length);
  const rooms = [];

  for (let rIdx = 1; rIdx < maxLen; rIdx++) {
    const ai = rowsAI[rIdx] || [];
    const ms = rowsMS[rIdx] || [];

    const rawStatus = String(ai[0] ?? '').trim();
    const rawAddress = String(ai[1] ?? '').trim();
    const rawCode = String(ai[2] ?? '').trim();
    const rawPrice = String(ai[3] ?? '').trim();
    const rawType = String(ai[4] ?? '').trim();
    const rawArea = String(ai[5] ?? '').trim();
    const rawBuilding = String(ai[6] ?? '').trim();
    const rawDistrict = String(ai[7] ?? '').trim();
    const rawImg = String(ai[8] ?? '').trim();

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

    const rawAmenities = String(ms[0] ?? '').trim();
    const rawServices = String(ms[1] ?? '').trim();
    const rawPayment = String(ms[2] ?? '').trim();
    const rawNote = String(ms[3] ?? '').trim();
    const landlordName = String(ms[5] ?? '').trim();

    const deposit = parseDeposit(rawPayment, price);
    const amenities = extractUtilitiesAndAmenities(`${rawAmenities} ${rawType}`, rawAmenities);
    const { electric, water } = extractElectricAndWater(`${rawServices}\n${rawNote}`);
    const description = [rawType, rawServices, rawPayment ? `Thanh toán: ${rawPayment}` : '', rawNote]
      .filter(Boolean)
      .join('\n')
      .slice(0, 350);

    const imgUrl = extractFormulaUrl(rawImg);
    const folderId = extractDriveFolderId(imgUrl);
    const fileId = folderId ? '' : extractDriveFileId(imgUrl);
    const dk = folderId || fileId || '';
    const dt = folderId ? '' : (fileId ? 'f' : '');

    const item = {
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
    };
    if (deposit) item.deposit = deposit;
    if (amenities) item.amenities = amenities;
    if (electric) item.electric_price = electric;
    if (water) item.water_price = water;
    if (description) item.description = description;
    if (landlordName) item.landlord_name = landlordName;
    if (dk) item.dk = dk;
    if (dt) item.dt = dt;

    rooms.push(item);
  }

  return rooms;
}

async function main() {
  const allRooms = [];
  for (let i = 0; i < TABS.length; i += 2) {
    const batch = TABS.slice(i, i + 2);
    const res = await Promise.all(batch.map((tab, offset) => processTab(tab, i + offset)));
    for (let j = 0; j < batch.length; j++) {
      console.log(`- ${batch[j].name}: ${res[j].length} active rooms`);
      allRooms.push(...res[j]);
    }
  }

  // Collect unique Drive folders vs single files
  const folderIds = new Set();
  const photos = {};
  for (const r of allRooms) {
    if (!r.dk) continue;
    if (r.dt === 'f') {
      photos[r.dk] = [r.dk];
    } else {
      folderIds.add(r.dk);
    }
  }

  const folderList = Array.from(folderIds);
  console.log(`Resolving ${folderList.length} unique Google Drive photo folders...`);
  let done = 0;
  let resolvedNonEmpty = 0;

  await runPool(folderList, 20, async (fid) => {
    const imgs = await resolveFolderWithTimeout(fid, 5500);
    if (imgs.length > 0) {
      const ids = imgs
        .slice(0, 6)
        .map(
          (p) =>
            p.id ||
            p.fileId ||
            extractDriveFileId(p.url) ||
            (String(p.url || '').match(/\/d\/([a-zA-Z0-9_-]{15,80})/)?.[1] || '')
        )
        .filter(Boolean);
      if (ids.length > 0) {
        photos[fid] = ids;
        resolvedNonEmpty++;
      }
    }
    done++;
    if (done % 150 === 0 || done === folderList.length) {
      console.log(`  Drive folders resolved: ${done}/${folderList.length} (${resolvedNonEmpty} with photos)`);
    }
  });

  const prio = { trong: 0, sap_trong: 1, da_coc: 2 };
  allRooms.sort((a, b) => (prio[a.status] ?? 9) - (prio[b.status] ?? 9) || a.price - b.price);

  const payload = {
    generated_at: new Date().toISOString(),
    total: allRooms.length,
    photos,
    items: allRooms,
  };

  await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
  await fs.writeFile(OUT_FILE, JSON.stringify(payload));
  const stat = await fs.stat(OUT_FILE);
  const withPhotosCount = allRooms.filter((r) => r.dk && photos[r.dk]?.length).length;
  console.log(
    `Wrote ${allRooms.length} rooms (${withPhotosCount} with cached photos) to ${OUT_FILE} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
