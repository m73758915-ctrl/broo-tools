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
        <div class="panel-title"><span class="step">١</span> المبلغ والنمو</div>
        <div class="row-2">
          <div class="field">
            <label for="p">المبلغ الابتدائي</label>
            <input id="p" type="number" inputmode="decimal" step="any" placeholder="مثال: 10000">
          </div>
          <div class="field">
            <label for="c">إضافة شهرية (اختياري)</label>
            <input id="c" type="number" inputmode="decimal" step="any" placeholder="مثال: 200">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="r">الفائدة السنوية ٪</label>
            <input id="r" type="number" inputmode="decimal" step="any" placeholder="مثال: 5">
          </div>
          <div class="field">
            <label for="y">عدد السنوات</label>
            <input id="y" type="number" inputmode="numeric" step="1" min="1" placeholder="مثال: 10">
          </div>
        </div>
        <div class="field">
          <label for="f">دورية التركيب</label>
          <select id="f">
            <option value="12">شهريًا</option>
            <option value="4">كل ثلاثة أشهر</option>
            <option value="2">نصف سنوي</option>
            <option value="1">سنويًا</option>
          </select>
        </div>
        <div class="out"></div>
      </section>`));

    const p = ws.querySelector('#p');
    const c = ws.querySelector('#c');
    const r = ws.querySelector('#r');
    const y = ws.querySelector('#y');
    const f = ws.querySelector('#f');
    const out = ws.querySelector('.out');

    function run() {
      const P = num(p.value);
      const C = num(c.value) || 0;
      const R = num(r.value);
      const Y = num(y.value);
      if (P === null || R === null || Y === null) { out.replaceChildren(); return; }
      if (P < 0 || C < 0 || R < 0 || Y <= 0) { out.innerHTML = '<div class="error">القيم يجب أن تكون غير سالبة، والمدة أكبر من صفر.</div>'; return; }

      const perYear = Number(f.value);
      const monthly = Math.pow(1 + R / 100 / perYear, perYear / 12) - 1;
      const months = Math.round(Y * 12);
      let bal = P;
      const rows = [];
      for (let m = 1; m <= months; m++) {
        bal = bal * (1 + monthly) + C;
        if (m % 12 === 0) rows.push({ year: m / 12, bal, paid: P + C * m });
      }
      const contributed = P + C * months;
      const profit = bal - contributed;

      const table = rows.length
        ? `<div style="margin-top:14px;overflow:auto;max-height:280px">
             <table style="width:100%;border-collapse:collapse;font-size:13px">
               <thead><tr>
                 <th style="text-align:start;padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.12);color:#9fb4ae">السنة</th>
                 <th style="text-align:start;padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.12);color:#9fb4ae">الرصيد</th>
                 <th style="text-align:start;padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.12);color:#9fb4ae">ما دفعته</th>
               </tr></thead>
               <tbody>${rows.map((x) => `<tr>
                 <td style="padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.06)">${fmt(x.year)}</td>
                 <td style="padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.06)">${fmt(x.bal, 2)}</td>
                 <td style="padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.06)">${fmt(x.paid, 2)}</td>
               </tr>`).join('')}</tbody>
             </table>
           </div>`
        : '';

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الرصيد بعد ${fmt(Y)} سنة</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(bal, 2)}</div>
          <div class="r-stats">
            <span>ما دفعته: <b>${fmt(contributed, 2)}</b></span>
            <span>الأرباح: <b>${fmt(profit, 2)}</b></span>
            <span>نسبة النمو: <b>${fmt(contributed ? (profit / contributed) * 100 : 0, 2)}٪</b></span>
          </div>
          ${table}
        </div>`;
    }

    [p, c, r, y].forEach((x) => x.addEventListener('input', run));
    f.addEventListener('change', run);
  },
};
