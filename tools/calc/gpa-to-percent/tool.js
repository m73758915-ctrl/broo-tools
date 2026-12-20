import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : null;
};
const fmt = (n, d = 2) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

const LETTERS = [
  [3.85, 'A'], [3.5, 'A−'], [3.15, 'B+'], [2.85, 'B'], [2.5, 'B−'],
  [2.15, 'C+'], [1.85, 'C'], [1.5, 'C−'], [1.15, 'D+'], [0.85, 'D'], [0.5, 'D−'],
];

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> معدلك</div>
        <div class="row-2">
          <div class="field">
            <label for="g">المعدل التراكمي</label>
            <input id="g" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 3.5">
          </div>
          <div class="field">
            <label for="s">من كم؟</label>
            <select id="s">
              <option value="4">من ٤.٠٠</option>
              <option value="5">من ٥.٠٠</option>
              <option value="100">من ١٠٠</option>
            </select>
          </div>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">التحويل تقديري: الطريقة المباشرة (المعدل ÷ السقف × ١٠٠). الجامعات تختلف في جداولها، فاعتمد جدول جامعتك عند التقديم الرسمي.</p>
      </section>`));

    const g = ws.querySelector('#g');
    const s = ws.querySelector('#s');
    const out = ws.querySelector('.out');

    function letter(scale4) {
      for (const [min, name] of LETTERS) if (scale4 >= min) return name;
      return 'F';
    }

    function run() {
      const G = num(g.value);
      if (G === null) { out.replaceChildren(); return; }
      const scale = Number(s.value);
      if (G < 0) { out.innerHTML = '<div class="error">المعدل لا يكون سالبًا.</div>'; return; }
      if (G > scale) { out.innerHTML = `<div class="error">المعدل أكبر من السقف المختار (${fmt(scale, 0)}).</div>`; return; }

      const pct = (G / scale) * 100;
      const on4 = (G / scale) * 4;
      const rows = [4, 3.5, 3, 2.5, 2].map((x) => `<span>معدل <b>${fmt(x, 2)}</b> من ٤ ← <b>${fmt((x / 4) * 100, 1)}٪</b></span>`).join('');

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} النسبة المئوية التقديرية</div>
          <div style="display:flex;gap:26px;flex-wrap:wrap">
            <div>
              <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr">${fmt(pct, 1)}٪</div>
              <div class="dim" style="font-size:12.5px">من ١٠٠</div>
            </div>
            <div>
              <div style="font-size:32px;font-weight:700;line-height:1.3;direction:ltr">${letter(on4)}</div>
              <div class="dim" style="font-size:12.5px">التقدير الحرفي التقريبي</div>
            </div>
          </div>
          <div class="r-stats">
            <span>معدلك على سلّم ٤.٠٠: <b>${fmt(on4, 2)}</b></span>
            <span>على سلّم ١٠٠: <b>${fmt(pct, 1)}</b></span>
            ${rows}
          </div>
        </div>`;
    }

    g.addEventListener('input', run);
    s.addEventListener('change', run);
  },
};
