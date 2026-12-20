/* فحص وظيفي لكل أدوات الموجة الثالثة: يفتح الأداة، يعبّي حقولها بعيّنة،
   يضغط الزر، ويتأكد أن الناتج ظهر بلا أخطاء console. */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:4173';
const SAMPLES = JSON.parse(fs.readFileSync(path.join(__dirname, 'wave3-samples.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (n, d) => console.log('  ✓ ' + n + (d ? ' — ' + d : ''));
const bad = (n, d) => { fails++; console.log('  ✗ ' + n + ' — ' + d); };

(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 900 });
  const errors = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));

  const START = Number(process.env.W3_START || 0);
  const COUNT = Number(process.env.W3_COUNT || 0);
  const ids = Object.keys(SAMPLES).slice(START, COUNT ? START + COUNT : undefined);
  console.log('فحص ' + ids.length + ' أداة جديدة:');

  for (const id of ids) {
    errors.length = 0;
    const sample = SAMPLES[id];
    try {
      await p.goto(BASE + '/t/' + id, { waitUntil: 'networkidle2' });
      await sleep(250);

      const filled = await p.evaluate((s) => {
        let n = 0;
        const setVal = (el2, v) => {
          el2.value = v;
          el2.dispatchEvent(new Event('input', { bubbles: true }));
          el2.dispatchEvent(new Event('change', { bubbles: true }));
          n++;
        };
        const single = document.querySelector('#tool-ws #in');
        if (single && typeof s === 'string') { setVal(single, s); return n; }
        Object.keys(s || {}).forEach((k) => {
          const f = document.querySelector('#tool-ws #f-' + k);
          if (f) setVal(f, String(s[k]));
        });
        return n;
      }, sample);

      if (!filled) { bad(id, 'ما لقيت حقول إدخال'); continue; }
      await p.evaluate(() => {
        const btn = document.querySelector('#tool-ws #go') || document.querySelector('#tool-ws .btn-primary');
        if (btn) btn.click();
      });
      await sleep(700);

      const out = await p.evaluate(() => {
        const host = document.querySelector('#tool-ws .out') || document.querySelector('#tool-ws .out-host');
        if (!host) return { text: '', err: '' };
        const errEl = host.querySelector('.error');
        return { text: host.textContent.replace(/\s+/g, ' ').trim(), err: errEl ? errEl.textContent.trim() : '' };
      });

      if (out.err) { bad(id, 'خطأ معروض: ' + out.err.slice(0, 80)); continue; }
      if (!out.text) { bad(id, 'لا ناتج'); continue; }
      if (errors.length) { bad(id, 'أخطاء console: ' + errors[0].slice(0, 90)); continue; }
      ok(id, out.text.slice(0, 60));
    } catch (e) {
      bad(id, e.message.slice(0, 90));
    }
  }

  await b.close();
  console.log(fails ? 'فشل ' + fails + ' من ' + ids.length : 'كل أدوات الموجة الثالثة تعمل (' + ids.length + ')');
  process.exit(fails ? 1 : 0);
})();
