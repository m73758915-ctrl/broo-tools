import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 2) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> تفاصيل القرض</div>
        <div class="row-2">
          <div class="field">
            <label for="p">مبلغ القرض</label>
            <input id="p" type="number" inputmode="decimal" step="any" placeholder="مثال: 50000">
          </div>
          <div class="field">
            <label for="r">الفائدة السنوية ٪</label>
            <input id="r" type="number" inputmode="decimal" step="any" placeholder="مثال: 6">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="n">المدة</label>
            <input id="n" type="number" inputmode="numeric" step="1" min="1" placeholder="مثال: 5">
          </div>
          <div class="field">
            <label for="u">الوحدة</label>
            <select id="u">
              <option value="y">سنوات</option>
              <option value="m">أشهر</option>
            </select>
          </div>
        </div>
        <div class="out"></div>
      </section>`));

    const p = ws.querySelector('#p');
    const r = ws.querySelector('#r');
    const n = ws.querySelector('#n');
    const u = ws.querySelector('#u');
    const out = ws.querySelector('.out');

    function run() {
      const P = num(p.value);
      const R = num(r.value);
      const N = num(n.value);
      if (P === null || R === null || N === null) { out.replaceChildren(); return; }
      if (P <= 0 || N <= 0 || R < 0) { out.innerHTML = '<div class="error">أدخل مبلغًا ومدة أكبر من صفر، وفائدة غير سالبة.</div>'; return; }

      const months = u.value === 'y' ? Math.round(N * 12) : Math.round(N);
      if (months < 1) { out.innerHTML = '<div class="error">المدة يجب أن تكون شهرًا واحدًا على الأقل.</div>'; return; }
      const i = R / 100 / 12;
      const pay = i === 0 ? P / months : (P * i) / (1 - Math.pow(1 + i, -months));
      const total = pay * months;
      const interest = total - P;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} القسط الشهري</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(pay, 2)}</div>
          <div class="r-stats">
            <span>عدد الأقساط: <b>${fmt(months)}</b> قسطًا شهريًا</span>
            <span>إجمالي المدفوع: <b>${fmt(total, 2)}</b></span>
            <span>إجمالي الفائدة: <b>${fmt(interest, 2)}</b></span>
            <span>نسبة الفائدة من المبلغ: <b>${fmt(P ? (interest / P) * 100 : 0, 2)}٪</b></span>
          </div>
        </div>`;
    }

    [p, r, n].forEach((x) => x.addEventListener('input', run));
    u.addEventListener('change', run);
  },
};
