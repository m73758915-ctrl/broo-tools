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
        <div class="panel-title"><span class="step">١</span> الدرجات</div>
        <p class="panel-sub">اكتب درجة كل مادة والدرجة العظمى لها. الدرجة العظمى الافتراضية ١٠٠.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;font-size:12.5px;color:#9fb4ae;margin-bottom:8px">
          <span>الدرجة</span><span>من</span><span style="width:32px"></span>
        </div>
        <div id="rows" style="display:flex;flex-direction:column;gap:8px"></div>
        <div class="actions">
          <button class="btn btn-ghost btn-sm" id="add">${icon('check', 16)} إضافة مادة</button>
          <button class="btn btn-ghost btn-sm" id="reset">مسح الكل</button>
        </div>
        <div class="out" style="margin-top:16px"></div>
      </section>`));

    const rows = ws.querySelector('#rows');
    const out = ws.querySelector('.out');

    function addRow() {
      const row = el(`
        <div class="frow" style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:center">
          <input class="g" type="number" inputmode="decimal" step="any" placeholder="الدرجة" style="min-width:0">
          <input class="m" type="number" inputmode="decimal" step="any" min="0" placeholder="من" value="100" style="min-width:0">
          <button class="btn-icon danger" type="button" title="حذف" aria-label="حذف">${icon('x', 14)}</button>
        </div>`);
      row.querySelector('.g').addEventListener('input', run);
      row.querySelector('.m').addEventListener('input', run);
      row.querySelector('button').onclick = () => {
        if (rows.children.length === 1) { row.querySelector('.g').value = ''; run(); return; }
        row.remove();
        run();
      };
      rows.appendChild(row);
    }

    function run() {
      const list = [...rows.children].map((r) => ({
        g: num(r.querySelector('.g').value),
        m: num(r.querySelector('.m').value),
      })).filter((x) => x.g !== null && x.m !== null && x.m > 0);

      if (!list.length) { out.replaceChildren(); return; }

      let sum = 0, max = 0;
      for (const c of list) { sum += c.g; max += c.m; }
      const pct = (sum / max) * 100;
      const simple = list.reduce((s, c) => s + (c.g / c.m) * 100, 0) / list.length;
      const hi = Math.max(...list.map((c) => (c.g / c.m) * 100));
      const lo = Math.min(...list.map((c) => (c.g / c.m) * 100));

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} متوسطك</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${pct.toFixed(2)} ٪</div>
          <div class="r-stats">
            <span>المجموع: <b>${fmt(sum, 2)}</b> من <b>${fmt(max, 2)}</b></span>
            <span>متوسط الدرجات كنسب: <b>${fmt(simple, 2)}٪</b></span>
            <span>أعلى مادة: <b>${fmt(hi, 2)}٪</b></span>
            <span>أدنى مادة: <b>${fmt(lo, 2)}٪</b></span>
            <span>عدد المواد: <b>${list.length}</b></span>
          </div>
        </div>`;
    }

    ws.querySelector('#add').onclick = () => { addRow(); run(); };
    ws.querySelector('#reset').onclick = () => {
      rows.replaceChildren();
      addRow();
      out.replaceChildren();
    };
    addRow();
    addRow();
    addRow();
  },
};
