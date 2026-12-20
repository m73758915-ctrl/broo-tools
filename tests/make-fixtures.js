/* يولّد ملفات الاختبار محليًا (PDF وصور) — لا تُرفع مع المستودع ولا تُنشر مع الموقع. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { PDFDocument, StandardFonts, rgb } = require('../js/lib/pdf-lib.min.js');

const DIR = path.join(__dirname, 'fixtures');
const MARK = path.join(DIR, '.generated-v1');

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function makePng(width, height, fill) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  let p = 0;
  for (let y = 0; y < height; y++) {
    raw[p++] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b] = fill(x, y);
      raw[p++] = r; raw[p++] = g; raw[p++] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

async function textPdf(file, pages, label) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([595.28, 841.89]);
    page.drawText(label + ' - Page ' + i, { x: 60, y: 760, size: 24, font, color: rgb(0, 0, 0) });
    for (let j = 0; j < 18; j++) {
      page.drawText('Line ' + (j + 1) + ': the quick brown fox jumps over the lazy dog. page ' + i, {
        x: 60, y: 720 - j * 22, size: 11, font, color: rgb(0.1, 0.1, 0.1),
      });
    }
  }
  fs.writeFileSync(file, await doc.save());
}

async function scannedPdf(file) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const rand = rng(42);
  for (let p = 0; p < 2; p++) {
    const png = makePng(900, 1200, () => {
      const n = rand() < 0.08 ? Math.floor(rand() * 55) : 0;
      return [235 - n, 235 - n, 235 - n];
    });
    const img = await doc.embedPng(png);
    const page = doc.addPage([595.28, 841.89]);
    page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    page.drawText('Scanned lecture page ' + (p + 1), { x: 60, y: 780, size: 16, font, color: rgb(0.1, 0.1, 0.1) });
  }
  fs.writeFileSync(file, await doc.save());
}

async function ensureFixtures(force) {
  if (!force && fs.existsSync(MARK)) return DIR;
  fs.mkdirSync(DIR, { recursive: true });
  await textPdf(path.join(DIR, 'report-3p.pdf'), 3, 'report-3p.pdf');
  await textPdf(path.join(DIR, 'notes-5p.pdf'), 5, 'notes-5p.pdf');
  await textPdf(path.join(DIR, 'single-1p.pdf'), 1, 'single-1p.pdf');
  fs.writeFileSync(path.join(DIR, 'image1.png'), makePng(900, 600, (x, y) => {
    if (x < 60 || x > 840 || y < 60 || y > 540) return [20, 120, 110];
    return [35, 230, 196];
  }));
  fs.writeFileSync(path.join(DIR, 'image2.png'), makePng(1400, 900, (x) => (Math.floor(x / 100) % 2 ? [15, 30, 35] : [20, 40, 46])));
  fs.writeFileSync(path.join(DIR, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#16b697"/><circle cx="60" cy="40" r="25" fill="#e9c98b"/></svg>');
  await scannedPdf(path.join(DIR, 'scanned.pdf'));
  if (!fs.existsSync(path.join(DIR, 'test-cert.pem'))) {
    require('child_process').execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '3650',
      '-subj', '/CN=adawat.test/O=Adawat Broo Tests', '-keyout', path.join(DIR, 'test-cert.key'),
      '-out', path.join(DIR, 'test-cert.pem')], { stdio: 'ignore' });
  }
  fs.writeFileSync(MARK, new Date().toISOString());
  return DIR;
}

module.exports = { ensureFixtures, makePng, DIR };

if (require.main === module) {
  ensureFixtures(true).then(() => {
    for (const f of fs.readdirSync(DIR)) console.log(f, fs.statSync(path.join(DIR, f)).size);
  });
}
