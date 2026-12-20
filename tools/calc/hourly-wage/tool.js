import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 2) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

const UNITS = [['h', 'بالساعة'], ['d', 'باليوم'], ['w', 'بالأسبوع'], ['m', 'بالشهر'], ['y', 'بالسنة']];

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الراتب وساعات العمل</div>
        <div class="row-2">
          <div class="field">
            <label for="amount">المبلغ</label>
            <input id="amount" type="number" inputmode="decimal" step="any" placeholder="مثال: 2500">
          </div>
          <div class="field">
            <label for="unit">المبلغ هذا الراتب</label>
            <select id="unit">${UNITS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="hw">ساعات العمل في الأسبوع</label>
            <input id="hw" type="number" inputmode="decimal" step="any" value="40">
          </div>
          <div class="field">
            <label for="dw">أيام العمل في الأسبوع</label>
            <input id="dw" type="number" inputmode="decimal" step="any" value="5">
          </div>
        </div>
        <div class="out"></div>
      </section>`));

    const amount = ws.querySelector('#amount');
    const unit = ws.querySelector('#unit');
    const hw = ws.querySelector('#hw');
    const dw = ws.querySelector('#dw');
    const out = ws.querySelector('.out');

    function run() {
      const A = num(amount.value);
      const HW = num(hw.value);
      const DW = num(dw.value);
      if (A === null || HW === null || DW === null) { out.replaceChildren(); return; }
      if (A < 0 || HW <= 0 || DW <= 0) { out.innerHTML = '<div class="error">أدخل مبلغًا غير سالب، وساعات وأيام عمل أكبر من صفر.</div>'; return; }

      const hoursPerDay = HW / DW;
      let hourly;
      if (unit.value === 'h') hourly = A;
      else if (unit.value === 'd') hourly = A / hoursPerDay;
      else if (unit.value === 'w') hourly = A / HW;
      else if (unit.value === 'm') hourly = A / (HW * 52 / 12);
      else hourly = A / (HW * 52);

      const daily = hourly * hoursPerDay;
      const weekly = hourly * HW;
      const monthly = weekly * 52 / 12;
      const yearly = weekly * 52;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} أجرك بالساعة</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(hourly, 2)}</div>
          <div class="r-stats">
            <span>في اليوم: <b>${fmt(daily, 2)}</b></span>
            <span>في الأسبوع: <b>${fmt(weekly, 2)}</b></span>
            <span>في الشهر (متوسط): <b>${fmt(monthly, 2)}</b></span>
            <span>في السنة: <b>${fmt(yearly, 2)}</b></span>
            <span>ساعات يومية: <b>${fmt(hoursPerDay, 2)}</b></span>
          </div>
        </div>`;
    }

    [amount, hw, dw].forEach((x) => x.addEventListener('input', run));
    unit.addEventListener('change', run);
  },
};
