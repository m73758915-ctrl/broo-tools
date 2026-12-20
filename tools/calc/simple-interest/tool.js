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
        <div class="panel-title"><span class="step">١</span> المبلغ والمدة</div>
        <div class="row-2">
          <div class="field">
            <label for="p">المبلغ الأصلي</label>
            <input id="p" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 10000">
          </div>
          <div class="field">
            <label for="r">الفائدة السنوية ٪</label>
            <input id="r" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 5">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="t">المدة</label>
            <input id="t" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 3">
          </div>
          <div class="field">
            <label for="u">الوحدة</label>
            <select id="u">
              <option value="y">سنوات</option>
              <option value="m">أشهر</option>
              <option value="d">أيام</option>
            </select>
          </div>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">الفائدة البسيطة تُحسب على المبلغ الأصلي فقط ولا تُضاف إليه، لذلك لا تتراكم. أما الفائدة المركبة فلها حاسبة منفصلة.</p>
      </section>`));

    const p = ws.querySelector('#p');
    const r = ws.querySelector('#r');
    const t = ws.querySelector('#t');
    const u = ws.querySelector('#u');
    const out = ws.querySelector('.out');

    function run() {
      const P = num(p.value);
      const R = num(r.value);
      const T = num(t.value);
      if (P === null || R === null || T === null) { out.replaceChildren(); return; }
      if (P < 0 || R < 0 || T < 0) { out.innerHTML = '<div class="error">كل القيم يجب أن تكون صفرًا أو أكثر.</div>'; return; }

      const years = u.value === 'y' ? T : u.value === 'm' ? T / 12 : T / 365;
      const interest = P * (R / 100) * years;
      const total = P + interest;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الفائدة البسيطة</div>
          <div style="display:flex;gap:26px;flex-wrap:wrap">
            <div>
              <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr">${fmt(interest)}</div>
              <div class="dim" style="font-size:12.5px">الفائدة</div>
            </div>
            <div>
              <div style="font-size:30px;font-weight:700;line-height:1.3;direction:ltr">${fmt(total)}</div>
              <div class="dim" style="font-size:12.5px">المجموع النهائي</div>
            </div>
          </div>
          <div class="r-stats">
            <span>المدة بالسنوات: <b>${fmt(years, 3)}</b></span>
            <span>الفائدة في السنة: <b>${fmt(P * (R / 100))}</b></span>
            <span>الفائدة في الشهر: <b>${fmt(P * (R / 100) / 12)}</b></span>
            <span>نسبة الفائدة من المبلغ: <b>${fmt(P ? (interest / P) * 100 : 0, 2)}٪</b></span>
          </div>
        </div>`;
    }

    [p, r, t].forEach((x) => x.addEventListener('input', run));
    u.addEventListener('change', run);
  },
};
