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
        <div class="panel-title"><span class="step">١</span> السعر والخصومات</div>
        <div class="field">
          <label for="p">السعر الأصلي</label>
          <input id="p" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 1000">
        </div>
        <div style="display:grid;grid-template-columns:1fr auto;gap:8px;font-size:12.5px;color:#9fb4ae;margin:14px 0 8px">
          <span>نسبة الخصم ٪</span><span style="width:32px"></span>
        </div>
        <div id="rows" style="display:flex;flex-direction:column;gap:8px"></div>
        <div class="actions">
          <button class="btn btn-ghost btn-sm" id="add" type="button">${icon('check', 16)} إضافة خصم</button>
        </div>
        <div class="out" style="margin-top:16px"></div>
        <p class="hint" style="margin-top:14px">الخصومات المتتالية تُحسب على السعر المتبقي لا على الأصلي: ٢٠٪ ثم ١٠٪ تعني خصمًا حقيقيًا ٢٨٪ لا ٣٠٪.</p>
      </section>`));

    const rows = ws.querySelector('#rows');
    const out = ws.querySelector('.out');

    function addRow(v = '') {
      const row = el(`
        <div class="frow" style="display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center">
          <input class="d" type="number" inputmode="decimal" step="any" min="0" max="100" placeholder="مثال: 20" value="${v}" style="min-width:0">
          <button class="btn-icon danger" type="button" title="حذف الخصم" aria-label="حذف الخصم">${icon('x', 14)}</button>
        </div>`);
      row.querySelector('.d').addEventListener('input', run);
      row.querySelector('button').onclick = () => {
        if (rows.children.length === 1) { row.querySelector('.d').value = ''; run(); return; }
        row.remove();
        run();
      };
      rows.appendChild(row);
    }

    const p = ws.querySelector('#p');

    function run() {
      const P = num(p.value);
      if (P === null) { out.replaceChildren(); return; }
      if (P <= 0) { out.innerHTML = '<div class="error">السعر يجب أن يكون أكبر من صفر.</div>'; return; }

      const list = [...rows.children].map((r) => num(r.querySelector('.d').value)).filter((x) => x !== null && x >= 0);
      if (!list.length) { out.replaceChildren(); return; }
      if (list.some((x) => x > 100)) { out.innerHTML = '<div class="error">نسبة الخصم لا تتجاوز ١٠٠٪.</div>'; return; }

      let price = P;
      const steps = [];
      for (const d of list) {
        const before = price;
        price = before * (1 - d / 100);
        steps.push(`<span>خصم ${fmt(d, 2)}٪: من <b>${fmt(before)}</b> إلى <b>${fmt(price)}</b></span>`);
      }
      const saved = P - price;
      const pct = (saved / P) * 100;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} السعر بعد كل الخصومات</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(price)}</div>
          <div class="r-stats">
            <span>وفّرت: <b>${fmt(saved)}</b></span>
            <span>نسبة الخصم الحقيقية: <b>${fmt(pct)}٪</b> من السعر الأصلي</span>
            <span>لو جُمعت النسب مباشرة لكانت: <b>${fmt(list.reduce((a, b) => a + b, 0))}٪</b></span>
            ${steps.join('')}
          </div>
        </div>`;
    }

    ws.querySelector('#add').onclick = () => { addRow(); run(); };
    p.addEventListener('input', run);
    addRow(); addRow();
  },
};
