import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 2) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> هدفك</div>
        <div class="row-2">
          <div class="field">
            <label for="goal">المبلغ الذي تريده</label>
            <input id="goal" type="number" inputmode="decimal" step="any" placeholder="مثال: 20000">
          </div>
          <div class="field">
            <label for="have">ما لديك الآن</label>
            <input id="have" type="number" inputmode="decimal" step="any" placeholder="مثال: 3000">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="monthly">تدّخر شهريًا</label>
            <input id="monthly" type="number" inputmode="decimal" step="any" placeholder="مثال: 400">
          </div>
          <div class="field">
            <label for="rate">عائد سنوي ٪ (اختياري)</label>
            <input id="rate" type="number" inputmode="decimal" step="any" placeholder="0">
          </div>
        </div>
        <div class="out"></div>
      </section>`));

    const goal = ws.querySelector('#goal');
    const have = ws.querySelector('#have');
    const monthly = ws.querySelector('#monthly');
    const rate = ws.querySelector('#rate');
    const out = ws.querySelector('.out');

    function run() {
      const G = num(goal.value);
      const H = num(have.value);
      const M = num(monthly.value);
      const R = num(rate.value) || 0;
      if (G === null || H === null || M === null) { out.replaceChildren(); return; }
      if (G <= 0 || H < 0 || M < 0 || R < 0) { out.innerHTML = '<div class="error">أدخل هدفًا أكبر من صفر وقيمًا غير سالبة.</div>'; return; }

      if (H >= G) {
        out.innerHTML = `<div class="result"><div class="r-head">${icon('check', 17)} وصلت بالفعل</div>
          <div class="r-stats"><span>ما لديك <b>${fmt(H, 2)}</b> يغطي هدفك <b>${fmt(G, 2)}</b>.</span></div></div>`;
        return;
      }
      if (M === 0 && R === 0) {
        out.innerHTML = '<div class="error">بدون ادخار شهري وبدون عائد لن يصل المبلغ إلى الهدف. اكتب مبلغًا شهريًا أكبر من صفر.</div>';
        return;
      }

      const mr = Math.pow(1 + R / 100, 1 / 12) - 1;
      let bal = H;
      let months = 0;
      const cap = 1200;
      while (bal < G && months < cap) {
        bal = bal * (1 + mr) + M;
        months++;
      }
      if (bal < G) {
        out.innerHTML = '<div class="error">المدة أطول من ١٠٠ سنة بهذه الأرقام. زد مبلغ الادخار الشهري.</div>';
        return;
      }
      const totalIn = H + M * months;
      const profit = bal - totalIn;

      const now = new Date();
      const end = new Date(now.getFullYear(), now.getMonth() + months, 1);
      const years = Math.floor(months / 12);
      const rem = months % 12;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} المدة التي تحتاجها</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3">
            ${years ? `${fmt(years)} سنة` : ''}${years && rem ? ' و' : ''}${rem || !years ? `${fmt(rem)} شهر` : ''}
          </div>
          <div class="r-stats">
            <span>أي <b>${fmt(months)}</b> شهرًا من الآن</span>
            <span>تاريخ الوصول التقريبي: <b>${MONTHS[end.getMonth()]} ${end.getFullYear()}</b></span>
            <span>إجمالي ما ستضيفه: <b>${fmt(M * months, 2)}</b></span>
            <span>الرصيد عند الوصول: <b>${fmt(bal, 2)}</b></span>
            ${R ? `<span>منها أرباح: <b>${fmt(profit, 2)}</b></span>` : ''}
          </div>
        </div>`;
    }

    [goal, have, monthly, rate].forEach((x) => x.addEventListener('input', run));
  },
};
