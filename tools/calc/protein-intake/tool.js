import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : null;
};
const fmt = (n, d = 1) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

const LEVELS = {
  idle: { name: 'قليل الحركة', g: 1.2 },
  active: { name: 'نشاط متوسط', g: 1.6 },
  strength: { name: 'تدريب قوة', g: 1.8 },
  athlete: { name: 'رياضي أو تضخيم', g: 2.2 },
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> وزنك ومستوى تدريبك</div>
        <div class="row-2">
          <div class="field">
            <label for="w">الوزن (كيلوغرام)</label>
            <input id="w" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 70">
          </div>
          <div class="field">
            <label for="lv">مستواك</label>
            <select id="lv">
              ${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">المدى الشائع للرياضيين ١٫٦–٢٫٢ غرام لكل كيلوغرام من وزن الجسم. من عنده مرض كلوي أو كبدي يستشير طبيبه قبل الزيادة.</p>
      </section>`));

    const w = ws.querySelector('#w');
    const lv = ws.querySelector('#lv');
    const out = ws.querySelector('.out');

    function run() {
      const W = num(w.value);
      if (W === null) { out.replaceChildren(); return; }
      if (W <= 0) { out.innerHTML = '<div class="error">الوزن يجب أن يكون أكبر من صفر.</div>'; return; }

      const L = LEVELS[lv.value];
      const g = W * L.g;
      const kcal = g * 4;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} بروتينك اليومي</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(g, 0)} غرام</div>
          <div class="r-stats">
            <span>حسب مستواك (${L.name}): <b>${fmt(L.g, 1)}</b> غرام لكل كيلوغرام</span>
            <span>موزّعًا على ٤ وجبات: <b>${fmt(g / 4, 0)}</b> غرام في الوجبة</span>
            <span>موزّعًا على ٣ وجبات: <b>${fmt(g / 3, 0)}</b> غرام في الوجبة</span>
            <span>السعرات القادمة من البروتين: <b>${fmt(kcal, 0)}</b> سعرة</span>
            <span>يعادل نحو <b>${fmt(g / 31, 0)}</b> صدر دجاج (٣١ غرام بروتين لكل ١٠٠ غرام)</span>
          </div>
        </div>`;
    }

    w.addEventListener('input', run);
    lv.addEventListener('change', run);
  },
};
