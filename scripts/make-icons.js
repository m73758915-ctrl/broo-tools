/* يولّد أيقونات التطبيق (PNG) من شعار الموقع نفسه.
   التشغيل: node scripts/make-icons.js
   يعتمد على Chrome الموجود على الجهاز (puppeteer-core). */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'assets', 'icons');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

const DEFS = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#35e6c4"/><stop offset="1" stop-color="#e9c98b"/></linearGradient></defs>`;

const GLYPH = `<g fill="none" stroke="url(#g)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M7 11.5 16 7l9 4.5-9 4.5-9-4.5Z"/><path d="M7 16.5 16 21l9-4.5"/><path d="M7 21.5 16 26l9-4.5"/>
</g>`;

/* radius = نصف قطر الزوايا في فضاء 32 (0 = مربع كامل)
   scale  = حجم الرمز داخل المربع */
function svgMarkup(size, radius, scale) {
  const bg = radius
    ? `<rect width="32" height="32" rx="${radius}" fill="#06120f"/>`
    : `<rect width="32" height="32" fill="#06120f"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}">${DEFS}${bg}
  <g transform="translate(16 16) scale(${scale}) translate(-16 -16.5)">${GLYPH}</g></svg>`;
}

const TARGETS = [
  // purpose=any — زوايا مدوّرة
  { file: 'icon-192.png', size: 192, radius: 7, scale: 1 },
  { file: 'icon-512.png', size: 512, radius: 7, scale: 1 },
  // maskable — خلفية تملأ المربع، والرمز داخل المنطقة الآمنة (٨٠٪)
  { file: 'icon-maskable-512.png', size: 512, radius: 0, scale: 0.82 },
  // iOS يضيف الزوايا بنفسه، فلا ندوّرها هنا
  { file: 'apple-touch-icon.png', size: 180, radius: 0, scale: 0.9 },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  try {
    for (const t of TARGETS) {
      const page = await browser.newPage();
      await page.setViewport({ width: t.size, height: t.size, deviceScaleFactor: 1 });
      await page.setContent(
        `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#06120f}svg{display:block}</style>${svgMarkup(t.size, t.radius, t.scale)}`,
        { waitUntil: 'load' }
      );
      await page.screenshot({ path: path.join(OUT, t.file), type: 'png' });
      await page.close();
      const { size } = fs.statSync(path.join(OUT, t.file));
      console.log('✓', t.file, t.size + '×' + t.size, (size / 1024).toFixed(1) + 'KB');
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
