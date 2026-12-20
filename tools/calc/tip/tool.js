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
        <div class="panel-title"><span class="step">١</span> الفاتورة</div>
        <div class="row-2">
          <div class="field">
            <label for="bill">قيمة الفاتورة</label>
            <input id="bill" type="number" inputmode="decimal" step="any" placeholder="مثال: 240">
          </div>
          <div class="field">
            <label for="people">عدد الأشخاص</label>
            <input id="people" type="number" inputmode="numeric" step="1" min="1" value="1">
          </div>
        </div>
        <div class="panel-title" style="margin-top:6px"><span class="step">٢</span> نسبة البقشيش</div>
        <div class="seg" id="quick">
          <button type="button" data-p="0">بدون</button>
          <button type="button" data-p="10">10٪</button>
          <button type="button" data-p="15" class="is-active">15٪</button>
          <button type="button" data-p="20">20٪</button>
        </div>
        <div class="field" style="margin-top:16px">
          <label for="pct">أو اكتب النسبة التي تريدها ٪</label>
          <input id="pct" type="number" inputmode="decimal" step="any" value="15">
        </div>
        <div class="out"></div>
      </section>`));

    const bill = ws.querySelector('#bill');
    const people = ws.querySelector('#people');
    const pct = ws.querySelector('#pct');
    const out = ws.querySelector('.out');

    ws.querySelectorAll('#quick button').forEach((btn) => {
      btn.onclick = () => {
        pct.value = btn.dataset.p;
        ws.querySelectorAll('#quick button').forEach((x) => x.classList.toggle('is-active', x === btn));
        run();
      };
    });

    function run() {
      const b = num(bill.value);
      const p = num(pct.value);
      const n = num(people.value);
      if (b === null || p === null) { out.replaceChildren(); return; }
      if (b < 0 || p < 0) { out.innerHTML = '<div class="error">القيم لا تكون سالبة.</div>'; return; }
      const count = n && n >= 1 ? Math.floor(n) : 1;
      const tip = (b * p) / 100;
      const total = b + tip;
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} المجموع النهائي</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(total, 2)}</div>
          <div class="r-stats">
            <span>الفاتورة: <b>${fmt(b, 2)}</b></span>
            <span>البقشيش (${fmt(p, 2)}٪): <b>${fmt(tip, 2)}</b></span>
            <span>المجموع: <b>${fmt(total, 2)}</b></span>
            ${count > 1 ? `<span>نصيب كل شخص من ${count}: <b>${fmt(total / count, 2)}</b> (بقشيشه ${fmt(tip / count, 2)})</span>` : ''}
          </div>
        </div>`;
    }

    bill.addEventListener('input', run);
    pct.addEventListener('input', () => {
      ws.querySelectorAll('#quick button').forEach((x) => x.classList.toggle('is-active', Number(x.dataset.p) === num(pct.value)));
      run();
    });
    people.addEventListener('input', run);
  },
};
