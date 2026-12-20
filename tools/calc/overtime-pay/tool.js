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
        <div class="panel-title"><span class="step">١</span> أجرك وساعاتك</div>
        <div class="row-2">
          <div class="field">
            <label for="r">أجر الساعة العادية</label>
            <input id="r" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 10">
          </div>
          <div class="field">
            <label for="h">الساعات العادية</label>
            <input id="h" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 160">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="o">الساعات الإضافية</label>
            <input id="o" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 20">
          </div>
          <div class="field">
            <label for="m">معامل الساعة الإضافية</label>
            <select id="m">
              <option value="1.25">١٫٢٥ ضعف</option>
              <option value="1.5" selected>١٫٥ ضعف</option>
              <option value="1.75">١٫٧٥ ضعف</option>
              <option value="2">ضعف كامل</option>
            </select>
          </div>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">المعامل يختلف بين الدول وقطاعات العمل. راجع قانون العمل عندك أو عقدك.</p>
      </section>`));

    const r = ws.querySelector('#r');
    const h = ws.querySelector('#h');
    const o = ws.querySelector('#o');
    const m = ws.querySelector('#m');
    const out = ws.querySelector('.out');

    function run() {
      const R = num(r.value);
      const H = num(h.value);
      const O = num(o.value);
      if (R === null || H === null || O === null) { out.replaceChildren(); return; }
      if (R < 0 || H < 0 || O < 0) { out.innerHTML = '<div class="error">كل القيم يجب أن تكون صفرًا أو أكثر.</div>'; return; }

      const mult = Number(m.value);
      const base = R * H;
      const otRate = R * mult;
      const otPay = otRate * O;
      const total = base + otPay;
      const hours = H + O;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الإجمالي</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(total)}</div>
          <div class="r-stats">
            <span>أجر الساعات العادية: <b>${fmt(base)}</b></span>
            <span>أجر الساعة الإضافية: <b>${fmt(otRate)}</b></span>
            <span>أجر الساعات الإضافية: <b>${fmt(otPay)}</b></span>
            <span>مجموع الساعات: <b>${fmt(hours, 1)}</b></span>
            <span>أجر الساعة بالمعدّل: <b>${fmt(hours ? total / hours : 0)}</b></span>
            <span>الزيادة من العمل الإضافي: <b>${fmt(base ? (otPay / base) * 100 : 0, 1)}٪</b> من الأجر العادي</span>
          </div>
        </div>`;
    }

    [r, h, o].forEach((x) => x.addEventListener('input', run));
    m.addEventListener('change', run);
  },
};
