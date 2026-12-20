import { el, icon, normalizeDigits, esc } from '/js/core/ui.js';

const fmt = (n) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n) : '—');

function powMod(b, e, m) {
  b %= m;
  let r = 1n;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return r;
}

function isPrime(n) {
  if (n < 2n) return false;
  for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n, s = 0n;
  while (d % 2n === 0n) { d /= 2n; s += 1n; }
  for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    let x = powMod(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let ok = false;
    for (let i = 1n; i < s; i++) {
      x = (x * x) % n;
      if (x === n - 1n) { ok = true; break; }
    }
    if (!ok) return false;
  }
  return true;
}

function factor(n) {
  const out = [];
  let m = n;
  for (let d = 2n; d * d <= m && d <= 1000000n; d += d === 2n ? 1n : 2n) {
    while (m % d === 0n) { out.push(d); m /= d; }
  }
  if (m > 1n) out.push(m);
  return out;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اكتب العدد</div>
        <div class="field">
          <label for="n">عدد صحيح أكبر من صفر</label>
          <input id="n" type="text" inputmode="numeric" placeholder="مثال: 97">
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('calc', 18)} افحص العدد</button>
        </div>
        <div class="out"></div>
      </section>`));

    const input = ws.querySelector('#n');
    const out = ws.querySelector('.out');

    function run() {
      const raw = normalizeDigits(input.value).replace(/[\s,٬]/g, '');
      if (!raw) { out.replaceChildren(); return; }
      if (!/^\d+$/.test(raw)) { out.innerHTML = '<div class="error">اكتب عددًا صحيحًا موجبًا فقط.</div>'; return; }
      const n = BigInt(raw);
      if (n === 0n) { out.innerHTML = '<div class="error">الصفر ليس عددًا أوليًا ولا مركّبًا.</div>'; return; }

      const prime = isPrime(n);
      const parts = factor(n);
      const isFull = parts.length > 1 || parts[0] === n;
      const facText = prime || n === 1n
        ? ''
        : parts.map((x) => fmt(Number(x))).join(' × ');

      let note = '';
      if (n === 1n) note = 'الواحد ليس عددًا أوليًا ولا مركّبًا.';
      else if (prime) note = 'لا يقبل القسمة إلا على نفسه وعلى ١.';
      else if (!isFull) note = 'العدد كبير: العوامل المعروضة جزئية.';

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} ${n === 1n ? 'ليس أوليًا' : prime ? 'عدد أولي' : 'عدد مركّب'}</div>
          <div style="font-size:30px;font-weight:700;color:${prime ? '#a9f4e4' : '#f0dcb4'};line-height:1.3;direction:ltr;text-align:right">${esc(raw)}</div>
          <div class="r-stats">
            <span>${note}</span>
            ${facText ? `<span>التحليل: <b style="direction:ltr;display:inline-block">${facText}</b></span>` : ''}
            ${n > 1n && !prime ? `<span>عدد العوامل الأولية: <b>${fmt(parts.length)}</b></span>` : ''}
          </div>
        </div>`;
    }

    input.addEventListener('input', run);
    ws.querySelector('#go').onclick = run;
  },
};
