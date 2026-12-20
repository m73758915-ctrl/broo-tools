/* فحص وظيفي سريع لعيّنة من الأدوات المدموجة (calc / images / dev / text). */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:4173';
const FIX = path.join(__dirname, 'fixtures');
const { ensureFixtures } = require('./make-fixtures');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (n, d) => console.log('  ✓ ' + n + (d ? ' — ' + d : ''));
const bad = (n, d) => { fails++; console.log('  ✗ ' + n + ' — ' + d); };

(async () => {
  await ensureFixtures();
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));

  async function run(id, { text, file } = {}) {
    errors.length = 0;
    await page.goto(BASE + '/t/' + id, { waitUntil: 'networkidle2' });
    await sleep(400);
    if (file) {
      const input = await page.waitForSelector('input[type=file]', { timeout: 15000 });
      await input.uploadFile(path.join(FIX, file));
      await sleep(900);
    }
    if (text) {
      const filled = await page.evaluate((t) => {
        const fields = Array.from(document.querySelectorAll('#tool-ws textarea, #tool-ws input[type=text], #tool-ws input[type=password], #tool-ws input[type=number]'));
        let n = 0;
        fields.forEach((f) => {
          if (f.readOnly || f.disabled) return;
          f.value = f.type === 'number' ? '50' : t;
          f.dispatchEvent(new Event('input', { bubbles: true }));
          f.dispatchEvent(new Event('change', { bubbles: true }));
          n++;
        });
        return n;
      }, text);
      if (!filled) return bad(id, 'لا توجد حقول إدخال');
    }
    const btn = await page.$('#tool-ws .btn-primary:not([disabled]), #tool-ws #go:not([disabled])');
    if (btn) { await btn.click(); await sleep(1600); } else { await sleep(700); }
    const out = await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll('#tool-ws .result, #tool-ws .out, #tool-ws .out-panel, #tool-ws .out-host, #tool-ws .file-list, #tool-ws .kv, #tool-ws .check-list, #tool-ws .pw-verdict, #tool-ws .swatches, #tool-ws .info-table, #tool-ws pre, #tool-ws textarea, #tool-ws [id*=out]'));
      let best = '';
      nodes.forEach((n) => {
        const t = (n.value || n.textContent || '').replace(/\s+/g, ' ').trim();
        if (t.length > best.length) best = t;
      });
      if (!best && document.querySelector('#tool-ws canvas, #tool-ws img')) best = 'معاينة مرسومة';
      return best.slice(0, 110);
    });
    if (errors.length) return bad(id, 'console: ' + errors[0].slice(0, 90));
    if (!out) return bad(id, 'لا نتيجة');
    ok(id, out.slice(0, 90));
  }

  console.log('فحص وظيفي لعيّنة مدموجة:');
  await run('percentage', { text: '50' });
  await run('gpa', { text: '90' });
  await run('bmi', { text: '70' });
  await run('compress-image', { file: 'image2.png' });
  await run('convert-image', { file: 'image1.png' });
  await run('json-format', { text: '{"a":1,"b":[2,3]}' });
  await run('base64', { text: 'أدوات برو' });
  await run('word-count', { text: 'أدوات برو تعمل داخل المتصفح. ملفاتك لا تغادر جهازك.' });
  await run('case-convert', { text: 'hello world test' });
  await run('password-strength', { text: 'Abc123!xyzQ' });
  await run('pin-generator', {});
  await run('text-hash', { text: 'adawat broo' });
  await run('text-encrypt', { text: 'نص سري للاختبار' });
  await run('gradient-generator', {});
  await run('palette-generator', {});
  await run('color-picker', {});
  await run('css-units', {});
  await run('glass-morphism', {});
  await run('text-icon', {});

  await browser.close();
  console.log(fails ? 'فشل ' + fails : 'العيّنة كلها تعمل');
  process.exit(fails ? 1 : 0);
})();
