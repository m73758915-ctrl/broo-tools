/* اختبارات أدوات الأمان الحرجة: تشفير/فك تشفير، رفض كلمة سر خاطئة، وبصمة شهادة. */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:4173';
const { execFileSync } = require('child_process');
const { ensureFixtures } = require('./make-fixtures');
const CERT = path.join(__dirname, 'fixtures', 'test-cert.pem');
/** البصمة تُحسب من ملف الشهادة نفسه عند التشغيل (لا نسخة محفوظة في الكود). */
function expectedFp() {
  const out = execFileSync('openssl', ['x509', '-in', CERT, '-noout', '-fingerprint', '-sha256'], { encoding: 'utf8' });
  return out.split('=')[1].trim();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (n, d) => console.log('  ✓ ' + n + (d ? ' — ' + d : ''));
const bad = (n, d) => { fails++; console.log('  ✗ ' + n + ' — ' + d); };

(async () => {
  await ensureFixtures();
  const EXPECTED_FP = expectedFp();
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));

  await p.goto(BASE + '/t/text-encrypt', { waitUntil: 'networkidle2' });
  await p.type('#text', 'رسالة سرية للاختبار 123');
  await p.type('#pass', 'MyStrongPass!2026');
  await p.$eval('#go', (el) => el.click());
  await sleep(900);
  const payload = await p.$eval('#res', (el) => el.value);
  payload.startsWith('أدوات-برو:1:') ? ok('صيغة الرسالة المشفّرة') : bad('صيغة الرسالة', payload.slice(0, 40));

  await p.$eval('[data-m="dec"]', (el) => el.click());
  await sleep(200);
  await p.$eval('#text', (el, v) => { el.value = v; }, payload);
  await p.$eval('#go', (el) => el.click());
  await sleep(1000);
  const plain = await p.$eval('#res', (el) => el.value).catch(() => '');
  plain === 'رسالة سرية للاختبار 123' ? ok('فكّ التشفير يعيد النص نفسه') : bad('فكّ التشفير', plain.slice(0, 60));

  await p.$eval('#pass', (el) => { el.value = 'wrong-pass'; });
  await p.$eval('#go', (el) => el.click());
  await sleep(900);
  const err = await p.$eval('.out-host', (el) => el.textContent.replace(/\s+/g, ' ').trim());
  /غير صحيحة|تعذّر/.test(err) ? ok('كلمة سر خاطئة مرفوضة', err.slice(0, 50)) : bad('كلمة سر خاطئة', err.slice(0, 60));

  const cert = fs.readFileSync(CERT, 'utf8');
  await p.goto(BASE + '/t/cert-base64', { waitUntil: 'networkidle2' });
  await p.$eval('#in', (el, c) => { el.value = c; }, cert);
  await p.$eval('#go', (el) => el.click());
  await sleep(900);
  const fp = await p.$$eval('.r-name', (els) => (els[0] ? els[0].textContent.trim() : ''));
  fp.replace(/:/g, '').toUpperCase() === EXPECTED_FP.replace(/:/g, '').toUpperCase() ? ok('بصمة الشهادة تطابق openssl') : bad('بصمة الشهادة', fp.slice(0, 30));

  errs.length ? bad('أخطاء صفحة', errs.join(' | ')) : ok('لا أخطاء صفحة');
  await b.close();
  console.log(fails ? 'فشل ' + fails : 'أدوات الأمان سليمة');
  process.exit(fails ? 1 : 0);
})();
