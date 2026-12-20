/* فحص أدوات الموجة الرابعة التي تعتمد على ملفات: صور و PDF وشهادة. */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const { ensureFixtures } = require('./make-fixtures');

const BASE = process.env.BASE || 'http://localhost:4173';
const FIX = path.join(__dirname, 'fixtures');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (n, d) => console.log('  ✓ ' + n + (d ? ' — ' + d : ''));
const bad = (n, d) => { fails++; console.log('  ✗ ' + n + ' — ' + d); };

const FILE_TOOLS = [
  ['extract-images', 'scanned.pdf'],
  ['palette-from-image', 'image1.png'],
  ['image-invert', 'image1.png'],
  ['image-posterize', 'image1.png'],
  ['image-pixelate', 'image1.png'],
  ['image-frame', 'image1.png'],
  ['image-rotate-free', 'image1.png'],
  ['image-bg-remove', 'image1.png'],
];

(async () => {
  await ensureFixtures();
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 900 });
  const errors = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));

  console.log('فحص أدوات الملفات:');
  for (const [id, fixture] of FILE_TOOLS) {
    errors.length = 0;
    try {
      await p.goto(BASE + '/t/' + id, { waitUntil: 'networkidle2' });
      await sleep(350);
      const input = await p.waitForSelector('#tool-ws input[type=file]', { timeout: 8000 });
      await input.uploadFile(path.join(FIX, fixture));
      await sleep(800);
      await p.evaluate(() => { const btn = document.querySelector('#tool-ws #go'); if (btn && !btn.disabled) btn.click(); });
      await sleep(3200);
      const out = await p.evaluate(() => {
        const host = document.querySelector('#tool-ws .out-panel, #tool-ws .out-host, #tool-ws .out');
        if (!host) return '';
        const err = host.querySelector('.error');
        return (err ? 'ERR:' + err.textContent : host.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      });
      if (!out) { bad(id, 'لا ناتج'); continue; }
      if (out.startsWith('ERR:')) { bad(id, out.slice(4, 70)); continue; }
      if (errors.length) { bad(id, 'أخطاء console: ' + errors[0].slice(0, 70)); continue; }
      ok(id, out);
    } catch (e) {
      bad(id, e.message.slice(0, 80));
    }
  }

  errors.length = 0;
  try {
    const cert = fs.readFileSync(path.join(FIX, 'test-cert.pem'), 'utf8');
    await p.goto(BASE + '/t/cert-expiry', { waitUntil: 'networkidle2' });
    await sleep(350);
    await p.evaluate((c) => {
      const f = document.querySelector('#tool-ws #f-pem');
      f.value = c;
      f.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#tool-ws #go').click();
    }, cert);
    await sleep(800);
    const out = await p.evaluate(() => (document.querySelector('#tool-ws .out') || {}).textContent?.replace(/\s+/g, ' ').trim().slice(0, 90) || '');
    if (!out || !/يوم/.test(out)) bad('cert-expiry', out || 'لا ناتج');
    else ok('cert-expiry', out);
  } catch (e) {
    bad('cert-expiry', e.message.slice(0, 80));
  }

  await b.close();
  console.log(fails ? 'فشل ' + fails : 'أدوات الملفات تعمل كلها');
  process.exit(fails ? 1 : 0);
})();
