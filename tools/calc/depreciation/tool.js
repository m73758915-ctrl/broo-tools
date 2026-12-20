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
        <div class="panel-title"><span class="step">١</span> الأصل</div>
        <div class="row-2">
          <div class="field">
            <label for="cost">سعر الشراء</label>
            <input id="cost" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 10000">
          </div>
          <div class="field">
            <label for="salv">القيمة المتبقية في النهاية</label>
            <input id="salv" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 1000">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="life">العمر (سنوات)</label>
            <input id="life" type="number" inputmode="numeric" step="1" min="1" placeholder="مثال: 5">
          </div>
          <div class="field">
            <label for="rate">نسبة التناقص السنوي ٪ (للطريقة الثانية)</label>
            <input id="rate" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 20">
          </div>
        </div>
        <div class="out"></div>
      </section>`));

    const cost = ws.querySelector('#cost');
    const salv = ws.querySelector('#salv');
    const life = ws.querySelector('#life');
    const rate = ws.querySelector('#rate');
    const out = ws.querySelector('.out');

    function run() {
      const C = num(cost.value);
      const L = num(life.value);
      if (C === null || L === null) { out.replaceChildren(); return; }
      const S = num(salv.value) ?? 0;
      const R = num(rate.value);
      if (C <= 0 || L < 1) { out.innerHTML = '<div class="error">سعر الشراء يجب أن يكون أكبر من صفر، والعمر سنة على الأقل.</div>'; return; }
      if (S < 0 || S > C) { out.innerHTML = '<div class="error">القيمة المتبقية يجب أن تكون بين صفر وسعر الشراء.</div>'; return; }
      if (L > 50) { out.innerHTML = '<div class="error">أدخل عمرًا أقل من ٥١ سنة.</div>'; return; }

      const years = Math.round(L);
      const straight = (C - S) / years;

      let declining = null;
      if (R !== null && R > 0 && R < 100) {
        declining = [];
        let book = C;
        for (let y = 1; y <= years; y++) {
          let dep = book * (R / 100);
          if (book - dep < S) dep = book - S;
          book -= dep;
          declining.push({ y, dep, book });
        }
      }

      const table = declining ? `
        <table style="width:100%;border-collapse:collapse;margin-top:14px;font-size:13px">
          <thead><tr style="color:#9fb4ae">
            <th style="text-align:right;padding:6px 4px">السنة</th>
            <th style="text-align:right;padding:6px 4px">قسط ثابت</th>
            <th style="text-align:right;padding:6px 4px">متبقٍ ثابت</th>
            <th style="text-align:right;padding:6px 4px">قسط متناقص</th>
            <th style="text-align:right;padding:6px 4px">متبقٍ متناقص</th>
          </tr></thead>
          <tbody>
          ${declining.map((d) => {
            const bookS = C - straight * d.y;
            return `<tr>
              <td style="padding:6px 4px">${d.y}</td>
              <td style="padding:6px 4px;direction:ltr;text-align:right">${fmt(straight)}</td>
              <td style="padding:6px 4px;direction:ltr;text-align:right">${fmt(Math.max(S, bookS))}</td>
              <td style="padding:6px 4px;direction:ltr;text-align:right">${fmt(d.dep)}</td>
              <td style="padding:6px 4px;direction:ltr;text-align:right">${fmt(d.book)}</td>
            </tr>`;
          }).join('')}
          </tbody>
        </table>` : '';

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الإهلاك السنوي بالقسط الثابت</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(straight)}</div>
          <div class="r-stats">
            <span>إجمالي ما يُهلك: <b>${fmt(C - S)}</b> على <b>${years}</b> سنة</span>
            <span>النسبة السنوية من سعر الشراء: <b>${fmt((straight / C) * 100)}٪</b></span>
            ${declining ? `<span>قسط السنة الأولى بالتناقص (${fmt(R, 1)}٪): <b>${fmt(declining[0].dep)}</b></span>` : '<span>أدخل نسبة تناقص سنوي لعرض الطريقة الثانية وجدول السنوات</span>'}
          </div>
          ${table}
        </div>`;
    }

    [cost, salv, life, rate].forEach((x) => x.addEventListener('input', run));
  },
};
