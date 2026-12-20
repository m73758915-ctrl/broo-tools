/* فحص سريع لكل أداة جاهزة: تُفتح، تُرسم، بلا أخطاء console. التشغيل: node tests/smoke.js */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:4173';
const DATA = path.join(__dirname, '..', 'data');
const OUT = path.join(__dirname, 'smoke-shots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cats = JSON.parse(fs.readFileSync(path.join(DATA, 'categories.json'), 'utf8'));
const all = cats.flatMap((c) =>
  JSON.parse(fs.readFileSync(path.join(DATA, c.id + '.json'), 'utf8')).map((t) => ({ ...t, category: c.id }))
);
const ready = all.filter((t) => t.ready);

fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  const START = Number(process.env.SM_START || 0);
  const COUNT = Number(process.env.SM_COUNT || 0);
  const list = ready.slice(START, COUNT ? START + COUNT : undefined);
  const problems = [];
  for (const t of list) {
    errors.length = 0;
    try {
      await page.goto(BASE + '/t/' + t.id, { waitUntil: 'domcontentloaded', timeout: 20000 });
      const panel = await page.waitForSelector('#tool-ws .panel', { timeout: 12000 }).catch(() => null);
      const title = await page.title();
      await sleep(80);
      if (!panel) problems.push(t.id + ': لا توجد لوحة');
      else if (errors.length) problems.push(t.id + ': ' + errors[0].slice(0, 90));
      else if (!title.includes(t.title)) problems.push(t.id + ': العنوان غير مطابق (' + title + ')');
    } catch (e) {
      problems.push(t.id + ': ' + e.message);
    }
  }

  const settle = async () => {
    await page.evaluate(async () => {
      const step = Math.max(200, window.innerHeight * 0.8);
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 90));
      }
      window.scrollTo(0, 0);
      document.querySelectorAll('.toast').forEach((t) => t.remove());
      await new Promise((r) => setTimeout(r, 400));
    });
  };

  async function safeShot(file) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: file });
  }

  await page.goto(BASE + '/tools', { waitUntil: 'networkidle2' });
  await sleep(600);
  await settle();
  await safeShot(path.join(OUT, 'catalogue.png'));

  for (const c of cats) {
    const t = ready.find((x) => x.category === c.id);
    if (!t) continue;
    await page.goto(BASE + '/t/' + t.id, { waitUntil: 'networkidle2' });
    await sleep(500);
    await settle();
    await safeShot(path.join(OUT, 'cat-' + c.id + '.png'));
  }

  await browser.close();
  if (problems.length) {
    console.log('مشاكل في ' + problems.length + ' أداة:');
    problems.forEach((p) => console.log('  ✗ ' + p));
    process.exit(1);
  }
  console.log('كل الأدوات (' + ready.length + ') تفتح بلا أخطاء.');
})();
