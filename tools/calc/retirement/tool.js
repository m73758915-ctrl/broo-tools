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
        <div class="panel-title"><span class="step">١</span> خطتك</div>
        <div class="row-2">
          <div class="field">
            <label for="age">عمرك الآن (سنة)</label>
            <input id="age" type="number" inputmode="numeric" step="1" min="0" placeholder="مثال: 30">
          </div>
          <div class="field">
            <label for="ret">سن التقاعد</label>
            <input id="ret" type="number" inputmode="numeric" step="1" min="1" placeholder="مثال: 60">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="cur">مدخراتك الآن</label>
            <input id="cur" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 10000">
          </div>
          <div class="field">
            <label for="mon">الإيداع الشهري</label>
            <input id="mon" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 500">
          </div>
        </div>
        <div class="field">
          <label for="rate">العائد السنوي المتوقع ٪</label>
          <input id="rate" type="number" inputmode="decimal" step="any" placeholder="مثال: 6">
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">الحساب يفترض عائدًا ثابتًا وإيداعًا في نهاية كل شهر، ولا يدخل التضخم ولا الضرائب. العائد الحقيقي يتحرك صعودًا وهبوطًا.</p>
      </section>`));

    const age = ws.querySelector('#age');
    const ret = ws.querySelector('#ret');
    const cur = ws.querySelector('#cur');
    const mon = ws.querySelector('#mon');
    const rate = ws.querySelector('#rate');
    const out = ws.querySelector('.out');

    function run() {
      const A = num(age.value);
      const R = num(ret.value);
      const C = num(cur.value) ?? 0;
      const M = num(mon.value) ?? 0;
      const Y = num(rate.value) ?? 0;
      if (A === null || R === null) { out.replaceChildren(); return; }
      if (A < 0 || R < 0 || C < 0 || M < 0) { out.innerHTML = '<div class="error">كل القيم يجب أن تكون صفرًا أو أكثر.</div>'; return; }
      if (R <= A) { out.innerHTML = '<div class="error">سن التقاعد يجب أن يكون أكبر من عمرك الحالي.</div>'; return; }

      const years = R - A;
      const months = Math.round(years * 12);
      const i = Y / 100 / 12;
      const growth = Math.pow(1 + i, months);
      const fv = C * growth + (i === 0 ? M * months : M * ((growth - 1) / i));
      const contributed = C + M * months;
      const profit = fv - contributed;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} المبلغ عند التقاعد</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(fv)}</div>
          <div class="r-stats">
            <span>سنوات الادخار: <b>${fmt(years, 1)}</b> سنة (<b>${fmt(months)}</b> شهرًا)</span>
            <span>ما ستودعه من جيبك: <b>${fmt(contributed)}</b></span>
            <span>أرباح الاستثمار: <b>${fmt(profit)}</b></span>
            <span>نصيب الأرباح من المبلغ النهائي: <b>${fmt(fv ? (profit / fv) * 100 : 0, 1)}٪</b></span>
            <span>لو أودعت بلا أي عائد: <b>${fmt(contributed)}</b></span>
          </div>
        </div>`;
    }

    [age, ret, cur, mon, rate].forEach((x) => x.addEventListener('input', run));
  },
};
