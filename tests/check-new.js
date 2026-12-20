const puppeteer = require('puppeteer-core');
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const BASE = 'http://localhost:4173';
const T = path.join(__dirname, '..', 'testfiles');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const pages = (f) => Number((execFileSync('pdfinfo', [f], { encoding: 'utf8' }).match(/Pages:\s+(\d+)/) || [])[1]);
let fails = 0;
const ok = (n, d) => console.log('  ✓ ' + n + (d ? ' — ' + d : ''));
const bad = (n, d) => { fails++; console.log('  ✗ ' + n + ' — ' + d); };

async function tool(b, slug, files, fn) {
  const dir = '/tmp/new-' + slug; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(e.message));
  const c = await p.createCDPSession();
  await c.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
  await p.goto(BASE + '/t/' + slug, { waitUntil: 'networkidle2' });
  const input = await p.waitForSelector('input[type=file]');
  await input.uploadFile(...files);
  await sleep(900);
  const out = await fn(p, dir);
  errs.length ? bad('أخطاء console في ' + slug, errs.join(' | ')) : ok('لا أخطاء console في ' + slug);
  await p.close();
  return out;
}
async function grab(p, dir) {
  await p.$eval('#dl', el => el.click());
  for (let i = 0; i < 80; i++) {
    const f = fs.readdirSync(dir).filter(x => !x.endsWith('.crdownload'));
    if (f.length) { await sleep(500); return path.join(dir, f[0]); }
    await sleep(200);
  }
  throw new Error('no download');
}

(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });

  await tool(b, 'pdf-info', [path.join(T, 'report-3p.pdf')], async (p) => {
    const txt = await p.$eval('.result', n => n.textContent.replace(/\s+/g, ' '));
    txt.includes('عدد الصفحات') && /عدد الصفحات\s*3/.test(txt) ? ok('معلومات الملف', txt.slice(0, 90)) : bad('معلومات الملف', txt.slice(0, 90));
  });

  await tool(b, 'add-blank-pages', [path.join(T, 'report-3p.pdf')], async (p, dir) => {
    await p.select('#where', 'start');
    await p.$eval('#count', el => { el.value = '2'; });
    await p.click('#go');
    await p.waitForSelector('.result');
    const f = await grab(p, dir);
    pages(f) === 5 ? ok('إضافة صفحتين في البداية', pages(f) + ' صفحات') : bad('إضافة صفحات', String(pages(f)));
  });

  await tool(b, 'reverse-pdf', [path.join(T, 'report-3p.pdf')], async (p, dir) => {
    await p.click('#go');
    await p.waitForSelector('.result');
    const f = await grab(p, dir);
    const txt = execFileSync('pdftotext', ['-q', f, '-'], { encoding: 'utf8' });
    const first = txt.split('\f')[0];
    first.includes('Page 3') ? ok('عكس الترتيب', 'الصفحة الأولى صارت 3') : bad('عكس الترتيب', first.slice(0, 60));
  });

  await tool(b, 'nup-pdf', [path.join(T, 'report-3p.pdf')], async (p, dir) => {
    await p.click('#go');
    await p.waitForSelector('.result');
    const f = await grab(p, dir);
    pages(f) === 2 ? ok('صفحتان في ورقة', '3 صفحات → ' + pages(f) + ' أوراق') : bad('N-up', String(pages(f)));
  });

  await b.close();
  console.log(fails ? 'فشل ' + fails : 'كل الجديد نجح');
  process.exit(fails ? 1 : 0);
})();
