import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : null;
};
const fmt = (n, d = 2) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الدرجات وأوزانها</div>
        <p class="panel-sub">اكتب درجة كل بند بالنسبة المئوية ووزنه. مجموع الأوزان الكامل ١٠٠.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;font-size:12.5px;color:#9fb4ae;margin-bottom:8px">
          <span>الدرجة ٪</span><span>الوزن ٪</span><span style="width:32px"></span>
        </div>
        <div id="rows" style="display:flex;flex-direction:column;gap:8px"></div>
        <div class="actions">
          <button class="btn btn-ghost btn-sm" id="add" type="button">${icon('check', 16)} إضافة بند</button>
          <button class="btn btn-ghost btn-sm" id="reset" type="button">مسح الكل</button>
        </div>
        <div class="out" style="margin-top:16px"></div>
      </section>`));

    const rows = ws.querySelector('#rows');
    const out = ws.querySelector('.out');

    function addRow(g = '', w = '') {
      const row = el(`
        <div class="frow" style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:center">
          <input class="g" type="number" inputmode="decimal" step="any" placeholder="الدرجة ٪" value="${g}" style="min-width:0">
          <input class="w" type="number" inputmode="decimal" step="any" min="0" placeholder="الوزن ٪" value="${w}" style="min-width:0">
          <button class="btn-icon danger" type="button" title="حذف البند" aria-label="حذف البند">${icon('x', 14)}</button>
        </div>`);
      row.querySelector('.g').addEventListener('input', run);
      row.querySelector('.w').addEventListener('input', run);
      row.querySelector('button').onclick = () => {
        if (rows.children.length === 1) { row.querySelector('.g').value = ''; row.querySelector('.w').value = ''; run(); return; }
        row.remove();
        run();
      };
      rows.appendChild(row);
      return row;
    }

    function run() {
      const list = [...rows.children].map((r) => ({
        g: num(r.querySelector('.g').value),
        w: num(r.querySelector('.w').value),
      })).filter((x) => x.g !== null && x.w !== null && x.w > 0);

      if (!list.length) { out.replaceChildren(); return; }

      let weight = 0;
      let sum = 0;
      for (const c of list) {
        weight += c.w;
        sum += c.g * c.w;
      }
      const weighted = sum / weight;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الدرجة الموزونة</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(weighted)}٪</div>
          <div class="r-stats">
            <span>مجموع الأوزان المدخلة: <b>${fmt(weight)}٪</b> من ١٠٠٪</span>
            <span>الباقي بلا وزن: <b>${fmt(Math.max(0, 100 - weight))}٪</b></span>
            <span>مجموع (الدرجة × الوزن): <b>${fmt(sum)}</b></span>
            ${Math.abs(weight - 100) < 0.01 ? '' : '<span>الدرجة محسوبة على الأوزان المدخلة فقط، لأنها لا تساوي ١٠٠٪</span>'}
          </div>
        </div>`;
    }

    ws.querySelector('#add').onclick = () => { addRow(); run(); };
    ws.querySelector('#reset').onclick = () => { rows.replaceChildren(); addRow(); addRow(); out.replaceChildren(); };
    addRow(); addRow(); addRow();
  },
};
