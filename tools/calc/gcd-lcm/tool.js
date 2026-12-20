import { el, icon, normalizeDigits, esc } from '/js/core/ui.js';

const fmt = (n) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n) : '—');

const gcd2 = (a, b) => {
  while (b) { [a, b] = [b, a % b]; }
  return a;
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الأعداد</div>
        <div class="field">
          <label for="nums">اكتب عددين أو أكثر، مفصولة بفاصلة أو مسافة</label>
          <input id="nums" type="text" inputmode="numeric" placeholder="مثال: 12, 18, 24">
          <span class="hint">أعداد صحيحة موجبة فقط.</span>
        </div>
        <div class="out"></div>
      </section>`));

    const input = ws.querySelector('#nums');
    const out = ws.querySelector('.out');

    function run() {
      const raw = normalizeDigits(input.value).trim();
      if (!raw) { out.replaceChildren(); return; }
      const parts = raw.split(/[^\d]+/).filter(Boolean).map(Number);
      if (parts.length < 2) { out.innerHTML = '<div class="error">اكتب عددين على الأقل، مثل: 12, 18.</div>'; return; }
      if (parts.some((n) => !Number.isSafeInteger(n) || n <= 0)) {
        out.innerHTML = '<div class="error">كل الأعداد يجب أن تكون صحيحة وموجبة.</div>';
        return;
      }

      let g = parts[0];
      for (const n of parts.slice(1)) g = gcd2(g, n);

      // المضاعف المشترك بدقة عبر BigInt
      let lcm = BigInt(parts[0]);
      for (const n of parts.slice(1)) {
        const a = lcm;
        const b = BigInt(n);
        let x = a, y = b;
        while (y) { const t = x % y; x = y; y = t; }
        lcm = (a / x) * b;
      }
      const lcmNum = Number(lcm);
      const coprime = g === 1;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} النتيجة</div>
          <div style="display:flex;gap:26px;flex-wrap:wrap">
            <div>
              <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr">${fmt(g)}</div>
              <div class="dim" style="font-size:12.5px">القاسم المشترك الأكبر</div>
            </div>
            <div>
              <div style="font-size:30px;font-weight:700;line-height:1.3;direction:ltr">${Number.isSafeInteger(lcmNum) ? fmt(lcmNum) : lcm.toString()}</div>
              <div class="dim" style="font-size:12.5px">المضاعف المشترك الأصغر</div>
            </div>
          </div>
          <div class="r-stats">
            <span>الأعداد: <b style="direction:ltr;display:inline-block">${esc(parts.join(', '))}</b></span>
            <span>${coprime ? 'الأعداد أولية فيما بينها (قاسمها المشترك ١)' : `تقبل القسمة جميعها على <b>${fmt(g)}</b>`}</span>
          </div>
        </div>`;
    }

    input.addEventListener('input', run);
  },
};
