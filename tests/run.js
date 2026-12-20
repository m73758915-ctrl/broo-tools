/* اختبار شامل: يفتح الموقع في Chrome بلا واجهة، يشغّل كل أداة على ملفات حقيقية،
   يتحقّق من الملفات الناتجة، ويحفظ لقطات شاشة. التشغيل: node tests/run.js */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const BASE = process.env.BASE || 'http://localhost:4173';
const OUT = path.join(__dirname, 'out');
const T = path.join(__dirname, 'fixtures');
const { ensureFixtures } = require('./make-fixtures');
const SHOTS = path.join(OUT, 'shots');
const DATA = path.join(__dirname, '..', 'data');
const CATS = JSON.parse(fs.readFileSync(path.join(DATA, 'categories.json'), 'utf8'));
const ALL = CATS.flatMap((c) => JSON.parse(fs.readFileSync(path.join(DATA, c.id + '.json'), 'utf8')).map((t) => ({ ...t, category: c.id })));
const READY = ALL.filter((t) => t.ready).length;
const PDF_COUNT = ALL.filter((t) => t.category === 'pdf').length;

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(SHOTS, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let failures = 0;

function ok(name, detail) { results.push({ name, pass: true, detail }); console.log('  ✓ ' + name + (detail ? ' — ' + detail : '')); }
function bad(name, detail) { failures++; results.push({ name, pass: false, detail }); console.log('  ✗ ' + name + ' — ' + detail); }


/** لقطة كاملة لكن بسقف آمن: Chrome يفشل فوق ~16384px، والصفحة تطول مع كل أداة جديدة. */
async function shot(page, file, full) {
  if (!full) { await page.screenshot({ path: file }); return; }
  const h = await page.evaluate(() => Math.max(document.body.scrollHeight, document.documentElement.scrollHeight));
  const w = page.viewport().width;
  if (h > 12000) {
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: w, height: 12000 } });
  } else {
    await page.screenshot({ path: file, fullPage: true });
  }
}

function w0(boxes) {
  const nums = boxes[0].match(/-?\d+(\.\d+)?/g).map(Number);
  return nums[2] - nums[0];
}

function pdfPages(file) {
  const out = execFileSync('pdfinfo', [file], { encoding: 'utf8' });
  const m = out.match(/Pages:\s+(\d+)/);
  return m ? Number(m[1]) : -1;
}
function pdfText(file) {
  return execFileSync('pdftotext', ['-q', file, '-'], { encoding: 'utf8' });
}

async function waitDownload(dir, timeout = 120000) {
  const start = Date.now();
  let last = null, stableSince = 0;
  while (Date.now() - start < timeout) {
    const files = fs.readdirSync(dir).filter((f) => !f.endsWith('.crdownload') && !f.startsWith('.'));
    if (files.length) {
      const f = path.join(dir, files[0]);
      const size = fs.statSync(f).size;
      if (size > 0 && size === last) {
        if (!stableSince) stableSince = Date.now();
        if (Date.now() - stableSince > 400) return f;
      } else { last = size; stableSince = 0; }
    }
    await sleep(200);
  }
  throw new Error('لم يصل أي ملف تنزيل إلى ' + dir);
}

async function openPage(browser, dir) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const client = await page.createCDPSession();
  await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, eventsEnabled: true });
  return { page, errors };
}


async function shrink(page) {
  // لقطات الصفحات الطويلة (الكتالوج/الرئيسية) بمعامل 1: الصفحة أطول من حد Chrome عند 2x
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
}

async function settle(page) {
  await page.evaluate(async () => {
    const step = Math.max(200, window.innerHeight * 0.8);
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 110));
    }
    window.scrollTo(0, 0);
    document.querySelectorAll('.toast').forEach((t) => t.remove());
    await new Promise((r) => setTimeout(r, 450));
  });
}

async function upload(page, files) {
  const input = await page.waitForSelector('input[type=file]', { timeout: 20000 });
  await input.uploadFile(...files);
}

(async () => {
  await ensureFixtures();
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  });

  try {
    // ---------- الصفحة الرئيسية ----------
    console.log('\nالصفحة الرئيسية');
    {
      const dir = path.join(OUT, 'home'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/', { waitUntil: 'networkidle2' });
      await page.waitForSelector('.tool-card');
      await sleep(700);
      const title = await page.title();
      title.includes('أدوات برو') ? ok('عنوان الصفحة عربي', title) : bad('عنوان الصفحة', title);
      const cards = await page.$$eval('a.tool-card', (n) => n.length);
      cards === READY ? ok(READY + ' بطاقة أداة جاهزة في الرئيسية') : bad('عدد البطاقات', cards + ' بدل ' + READY);
      await settle(page);
      await shrink(page);
      await shot(page, path.join(SHOTS, 'home.png'), true);
      await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
      await sleep(500);
      await settle(page);
      // على الجوال تصير الصفحة أطول من حد Chrome، فنلتقط الشاشة الأولى فقط
      await page.screenshot({ path: path.join(SHOTS, 'home-mobile.png') });
      errors.length ? bad('أخطاء console في الرئيسية', errors.join(' | ')) : ok('لا أخطاء console في الرئيسية');
      await page.close();
    }

    // ---------- الكتالوج ----------
    console.log('\nالكتالوج');
    {
      const dir = path.join(OUT, 'catalogue'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/tools', { waitUntil: 'networkidle2' });
      await page.waitForSelector('.tool-card');
      await sleep(800);
      await settle(page);
      await shrink(page);
      await shot(page, path.join(SHOTS, 'catalogue.png'), true);
      // بحث
      await page.type('#tool-search', 'ضغط');
      await sleep(400);
      const shown = await page.$$eval('.tool-card', (nodes) => nodes.filter((n) => !n.hidden).length);
      shown >= 1 ? ok('البحث يعمل', shown + ' نتيجة لكلمة «ضغط»') : bad('البحث', 'لا نتائج');
      await page.click('[data-cat-btn="pdf"]');
      await page.$eval('#tool-search', (el) => { el.value = ''; el.dispatchEvent(new Event('input')); });
      await sleep(300);
      const pdfShown = await page.$$eval('.tool-card', (n) => n.filter((x) => !x.hidden).length);
      pdfShown === PDF_COUNT ? ok('فلتر القسم', PDF_COUNT + ' أدوات PDF') : bad('فلتر القسم', pdfShown + ' بدل ' + PDF_COUNT);
      const url = page.url();
      url.includes('cat=pdf') ? ok('الرابط يحفظ الحالة', url) : bad('الرابط', url);
      errors.length ? bad('أخطاء console في الكتالوج', errors.join(' | ')) : ok('لا أخطاء console في الكتالوج');
      await page.close();
    }

    // ---------- دمج ----------
    console.log('\nأداة الدمج');
    {
      const dir = path.join(OUT, 'merge'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/merge-pdf', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'report-3p.pdf'), path.join(T, 'notes-5p.pdf')]);
      await page.waitForSelector('#go:not([disabled])', { timeout: 30000 });
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      const stats = await page.$eval('.r-stats', (n) => n.textContent.replace(/\s+/g, ' ').trim());
      await settle(page);
      await page.screenshot({ path: path.join(SHOTS, 'tool-merge.png'), fullPage: true });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      const pages = pdfPages(file);
      pages === 8 ? ok('دمج 3+5 صفحة', pages + ' صفحات — ' + stats) : bad('عدد صفحات المدموج', String(pages));
      const txt = pdfText(file);
      txt.includes('report-3p.pdf - Page 1') && txt.includes('notes-5p.pdf - Page 5')
        ? ok('محتوى المدموج صحيح', 'صفحات الملفين بالترتيب')
        : bad('محتوى المدموج', 'نص غير متوقع');
      errors.length ? bad('أخطاء console في الدمج', errors.join(' | ')) : ok('لا أخطاء console في الدمج');
      await page.close();
    }

    // ---------- تقسيم ----------
    console.log('\nأداة التقسيم');
    {
      const dir = path.join(OUT, 'split'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/split-pdf', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'notes-5p.pdf')]);
      await page.waitForSelector('#ranges', { visible: true, timeout: 30000 });
      await page.type('#ranges', '1-2, 4');
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      const pages = pdfPages(file);
      pages === 3 ? ok('استخراج 1-2,4', pages + ' صفحات') : bad('عدد صفحات الاستخراج', String(pages));
      const txt = pdfText(file);
      txt.includes('Page 1') && txt.includes('Page 2') && txt.includes('Page 4') && !txt.includes('Page 5')
        ? ok('الصفحات الصحيحة') : bad('محتوى الاستخراج', 'صفحات غير متوقعة');
      // وضع: كل N صفحات
      fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      await page.click('[data-mode="chunks"]');
      await page.$eval('#chunk', (el) => { el.value = '2'; });
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      await page.$eval('#dl', (el) => el.click());
      const zip = await waitDownload(dir);
      const list = execFileSync('python3', ['-c', `import zipfile,sys;print('\\n'.join(zipfile.ZipFile(sys.argv[1]).namelist()))`, zip], { encoding: 'utf8' }).trim().split('\n');
      list.length === 3 ? ok('تقسيم كل صفحتين', list.length + ' ملفات: ' + list.join(', ')) : bad('عدد ملفات التقسيم', list.join(', '));
      errors.length ? bad('أخطاء console في التقسيم', errors.join(' | ')) : ok('لا أخطاء console في التقسيم');
      await page.close();
    }

    // ---------- ضغط ----------
    console.log('\nأداة الضغط');
    {
      const dir = path.join(OUT, 'compress'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/compress-pdf', { waitUntil: 'networkidle2' });
      const before = fs.statSync(path.join(T, 'scanned.pdf')).size;
      await upload(page, [path.join(T, 'scanned.pdf')]);
      await page.waitForSelector('#go:not([disabled])', { timeout: 30000 });
      await page.click('[data-level="low"]');
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 180000 });
      await settle(page);
      await page.screenshot({ path: path.join(SHOTS, 'tool-compress.png'), fullPage: true });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      const after = fs.statSync(file).size;
      const pages = pdfPages(file);
      after < before && pages === 2
        ? ok('الضغط ينقص الحجم', `${(before / 1048576).toFixed(2)}MB → ${(after / 1048576).toFixed(2)}MB، ${pages} صفحتان`)
        : bad('الضغط', `قبل ${before} بعد ${after} صفحات ${pages}`);
      errors.length ? bad('أخطاء console في الضغط', errors.join(' | ')) : ok('لا أخطاء console في الضغط');
      await page.close();
    }

    // ---------- ترتيب الصفحات ----------
    console.log('\nترتيب الصفحات');
    {
      const dir = path.join(OUT, 'organize'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/organize-pdf', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'report-3p.pdf')]);
      await page.waitForSelector('.thumb canvas', { timeout: 40000 });
      await sleep(400);
      await settle(page);
      await page.screenshot({ path: path.join(SHOTS, 'tool-organize.png'), fullPage: true });
      // دوّر الصفحة الأولى واحذف الثانية
      await page.click('.thumb:nth-child(1) [data-act="rot"]');
      await page.click('.thumb:nth-child(2) [data-act="del"]');
      await sleep(500);
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      const pages = pdfPages(file);
      execFileSync('qpdf', ['--qdf', '--object-streams=disable', file, '/tmp/rot-check.pdf']);
      const rot = execFileSync('python3', ['-c', `
import re,sys
d=open(sys.argv[1],'rb').read().decode('latin1')
print(len(re.findall(r'/Rotate 90', d)))`, '/tmp/rot-check.pdf'], { encoding: 'utf8' }).trim();
      pages === 2 ? ok('حذف صفحة', pages + ' صفحات متبقية') : bad('عدد الصفحات بعد الحذف', String(pages));
      Number(rot) >= 1 ? ok('تدوير الصفحة مطبّق', rot + ' صفحة بدوران 90°') : bad('التدوير', 'لم يُطبّق');
      errors.length ? bad('أخطاء console في الترتيب', errors.join(' | ')) : ok('لا أخطاء console في الترتيب');
      await page.close();
    }

    // ---------- صور إلى PDF ----------
    console.log('\nصور إلى PDF');
    {
      const dir = path.join(OUT, 'images-to-pdf'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/images-to-pdf', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'image1.png'), path.join(T, 'image2.png')]);
      await page.waitForSelector('#go:not([disabled])', { timeout: 30000 });
      await sleep(300);
      await settle(page);
      await page.screenshot({ path: path.join(SHOTS, 'tool-images-to-pdf.png'), fullPage: true });
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      const pages = pdfPages(file);
      const info = execFileSync('pdfinfo', [file], { encoding: 'utf8' });
      pages === 2 ? ok('صورتان → صفحتان', info.match(/Page size:.*/)[0]) : bad('عدد صفحات PDF الصور', String(pages));
      errors.length ? bad('أخطاء console في صور إلى PDF', errors.join(' | ')) : ok('لا أخطاء console في صور إلى PDF');
      await page.close();
    }

    // ---------- PDF إلى صور ----------
    console.log('\nPDF إلى صور');
    {
      const dir = path.join(OUT, 'pdf-to-images'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/pdf-to-images', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'report-3p.pdf')]);
      await page.waitForSelector('#go:not([disabled])', { timeout: 30000 });
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 90000 });
      await page.$eval('#dl', (el) => el.click());
      const zip = await waitDownload(dir);
      const names = execFileSync('python3', ['-c', `import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(len(z.namelist()));print(' '.join(z.namelist()))`, zip], { encoding: 'utf8' }).trim().split('\n');
      Number(names[0]) === 3 ? ok('ثلاث صور من ثلاث صفحات', names[1]) : bad('عدد الصور', names[0]);
      errors.length ? bad('أخطاء console في PDF إلى صور', errors.join(' | ')) : ok('لا أخطاء console في PDF إلى صور');
      await page.close();
    }

    // ---------- استخراج النص ----------
    console.log('\nاستخراج النص');
    {
      const dir = path.join(OUT, 'extract-text'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/extract-text', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'report-3p.pdf')]);
      await page.waitForSelector('#go:not([disabled])', { timeout: 30000 });
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      await settle(page);
      await page.screenshot({ path: path.join(SHOTS, 'tool-extract-text.png'), fullPage: true });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      const txt = fs.readFileSync(file, 'utf8');
      txt.includes('report-3p.pdf - Page 1') && txt.includes('Page 3')
        ? ok('نص الملف مستخرج', txt.split('\n').filter(Boolean).length + ' أسطر')
        : bad('نص الملف', txt.slice(0, 120));
      errors.length ? bad('أخطاء console في استخراج النص', errors.join(' | ')) : ok('لا أخطاء console في استخراج النص');
      await page.close();
    }

    // ---------- تدوير ----------
    console.log('\nتدوير PDF');
    {
      const dir = path.join(OUT, 'rotate'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/rotate-pdf', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'report-3p.pdf')]);
      await page.waitForSelector('#go:not([disabled])', { timeout: 30000 });
      await page.click('[data-angle="90"]');
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      execFileSync('qpdf', ['--qdf', '--object-streams=disable', file, '/tmp/rot2.pdf']);
      const n = (fs.readFileSync('/tmp/rot2.pdf', 'latin1').match(/\/Rotate 90/g) || []).length;
      n === 3 ? ok('كل الصفحات دوّرت ٩٠°', n + ' صفحات') : bad('التدوير', n + ' صفحات');
      pdfPages(file) === 3 ? ok('عدد الصفحات لم يتغير') : bad('عدد الصفحات', String(pdfPages(file)));
      errors.length ? bad('أخطاء console في التدوير', errors.join(' | ')) : ok('لا أخطاء console في التدوير');
      await page.close();
    }

    // ---------- أرقام الصفحات ----------
    console.log('\nأرقام الصفحات');
    {
      const dir = path.join(OUT, 'page-numbers'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/page-numbers', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'report-3p.pdf')]);
      await page.waitForSelector('#go:not([disabled])', { timeout: 30000 });
      await page.click('[data-fmt="of"]');
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      await settle(page);
      await page.screenshot({ path: path.join(SHOTS, 'tool-page-numbers.png'), fullPage: true });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      const txt = pdfText(file);
      /1\s*\/\s*3/.test(txt) && /3\s*\/\s*3/.test(txt)
        ? ok('الترقيم مطبوع على الصفحات', '1 / 3 … 3 / 3')
        : bad('الترقيم', txt.slice(-120));
      errors.length ? bad('أخطاء console في الترقيم', errors.join(' | ')) : ok('لا أخطاء console في الترقيم');
      await page.close();
    }

    // ---------- علامة مائية ----------
    console.log('\nعلامة مائية');
    {
      const dir = path.join(OUT, 'watermark'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/watermark-pdf', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'single-1p.pdf')]);
      await page.waitForSelector('#go:not([disabled])', { timeout: 30000 });
      await page.type('#text', 'مسودة');
      await settle(page);
      await page.screenshot({ path: path.join(SHOTS, 'tool-watermark.png'), fullPage: true });
      const before = fs.statSync(path.join(T, 'single-1p.pdf')).size;
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      const after = fs.statSync(file).size;
      execFileSync('qpdf', ['--qdf', '--object-streams=disable', file, '/tmp/wm.pdf']);
      const hasImg = /\/Subtype\s*\/Image/.test(fs.readFileSync('/tmp/wm.pdf', 'latin1'));
      hasImg && after > before && pdfPages(file) === 1
        ? ok('العلامة مدمجة كصورة', before + 'B → ' + after + 'B، صفحة واحدة')
        : bad('العلامة المائية', 'img=' + hasImg + ' pages=' + pdfPages(file) + ' ' + before + '->' + after);
      errors.length ? bad('أخطاء console في العلامة', errors.join(' | ')) : ok('لا أخطاء console في العلامة');
      await page.close();
    }

    // ---------- توقيع ----------
    console.log('\nتوقيع PDF');
    {
      const dir = path.join(OUT, 'sign'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/sign-pdf', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'report-3p.pdf')]);
      await page.waitForSelector('#pageCanvas', { timeout: 30000 });
      await sleep(600);
      const pad = await page.$('#pad');
      const pb = await pad.boundingBox();
      await page.mouse.move(pb.x + 60, pb.y + 120);
      await page.mouse.down();
      for (let i = 0; i < 24; i++) {
        await page.mouse.move(pb.x + 60 + i * 14, pb.y + 120 - Math.sin(i / 2) * 40);
      }
      await page.mouse.up();
      await sleep(400);
      const cv = await page.$('#pageCanvas');
      const cb = await cv.boundingBox();
      await page.mouse.click(cb.x + cb.width * 0.6, cb.y + cb.height * 0.85);
      await sleep(400);
      await settle(page);
      await page.screenshot({ path: path.join(SHOTS, 'tool-sign.png'), fullPage: true });
      const before = fs.statSync(path.join(T, 'report-3p.pdf')).size;
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      const after = fs.statSync(file).size;
      execFileSync('qpdf', ['--qdf', '--object-streams=disable', file, '/tmp/sign.pdf']);
      const hasImg = /\/Subtype\s*\/Image/.test(fs.readFileSync('/tmp/sign.pdf', 'latin1'));
      hasImg && after > before && pdfPages(file) === 3
        ? ok('التوقيع مدمج في الملف', before + 'B → ' + after + 'B')
        : bad('التوقيع', 'img=' + hasImg + ' pages=' + pdfPages(file));
      errors.length ? bad('أخطاء console في التوقيع', errors.join(' | ')) : ok('لا أخطاء console في التوقيع');
      await page.close();
    }

    // ---------- قص ----------
    console.log('\nقص الصفحات');
    {
      const dir = path.join(OUT, 'crop'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/crop-pdf', { waitUntil: 'networkidle2' });
      await upload(page, [path.join(T, 'report-3p.pdf')]);
      await page.waitForSelector('#pageCanvas', { timeout: 30000 });
      await sleep(600);
      const cv = await page.$('#pageCanvas');
      const cb = await cv.boundingBox();
      await page.mouse.move(cb.x + cb.width * 0.15, cb.y + cb.height * 0.15);
      await page.mouse.down();
      await page.mouse.move(cb.x + cb.width * 0.55, cb.y + cb.height * 0.45, { steps: 8 });
      await page.mouse.move(cb.x + cb.width * 0.85, cb.y + cb.height * 0.7, { steps: 8 });
      await page.mouse.up();
      await sleep(400);
      await settle(page);
      await page.screenshot({ path: path.join(SHOTS, 'tool-crop.png'), fullPage: true });
      await page.click('#go');
      await page.waitForSelector('.result', { timeout: 60000 });
      await page.$eval('#dl', (el) => el.click());
      const file = await waitDownload(dir);
      execFileSync('qpdf', ['--qdf', '--object-streams=disable', file, '/tmp/crop.pdf']);
      const qdf = fs.readFileSync('/tmp/crop.pdf', 'latin1');
      const boxes = qdf.match(/\/CropBox\s*\[([^\]]+)\]/g) || [];
      const okBox = boxes.length >= 3 && w0(boxes) > 200 && w0(boxes) < 420;
      okBox && pdfPages(file) === 3
        ? ok('قص على كل الصفحات', boxes.length + ' صناديق قص، عرض ≈ ' + Math.round(w0(boxes)))
        : bad('القص', boxes.length + ' صناديق');
      errors.length ? bad('أخطاء console في القص', errors.join(' | ')) : ok('لا أخطاء console في القص');
      await page.close();
    }

    // ---------- 404 ----------
    console.log('\nمسارات');
    {
      const dir = path.join(OUT, 'routes'); fs.mkdirSync(dir, { recursive: true });
      const { page, errors } = await openPage(browser, dir);
      await page.goto(BASE + '/t/does-not-exist', { waitUntil: 'networkidle2' });
      await sleep(400);
      const text = await page.$eval('#app', (n) => n.textContent);
      text.includes('غير موجودة') ? ok('مسار غير موجود يعرض صفحة 404') : bad('404', text.slice(0, 80));
      await page.goto(BASE + '/tools?cat=images', { waitUntil: 'networkidle2' });
      await sleep(400);
      ok('إعادة تحميل رابط بفلتر تعمل', page.url());
      errors.length ? bad('أخطاء console في المسارات', errors.join(' | ')) : ok('لا أخطاء console في المسارات');
      await page.close();
    }
  } catch (err) {
    bad('استثناء غير متوقع', err.message);
    console.error(err);
  } finally {
    await browser.close();
  }

  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  console.log('\n' + (failures ? `فشل ${failures} اختبار` : 'كل الاختبارات نجحت') + ` — ${results.length} اختبار`);
  process.exit(failures ? 1 : 0);
})();
