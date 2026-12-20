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
        <div class="panel-title"><span class="step">١</span> الراتب والخصومات</div>
        <div class="row-2">
          <div class="field">
            <label for="gross">الراتب الإجمالي الشهري</label>
            <input id="gross" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 5000">
          </div>
          <div class="field">
            <label for="ins">التأمين الاجتماعي ٪</label>
            <input id="ins" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 7">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="tax">ضريبة الدخل ٪</label>
            <input id="tax" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 5">
          </div>
          <div class="field">
            <label for="other">خصومات أخرى (مبلغ)</label>
            <input id="other" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 100">
          </div>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">النسب هنا بسيطة على كامل الراتب. كثير من الدول تحسب الضريبة بشرائح متغيّرة، فراجع جدول الشرائح المحلي إن كان يهمّك رقم دقيق.</p>
      </section>`));

    const gross = ws.querySelector('#gross');
    const ins = ws.querySelector('#ins');
    const tax = ws.querySelector('#tax');
    const other = ws.querySelector('#other');
    const out = ws.querySelector('.out');

    function run() {
      const G = num(gross.value);
      const I = num(ins.value) ?? 0;
      const T = num(tax.value) ?? 0;
      const O = num(other.value) ?? 0;
      if (G === null) { out.replaceChildren(); return; }
      if (G < 0 || I < 0 || T < 0 || O < 0) { out.innerHTML = '<div class="error">كل القيم يجب أن تكون صفرًا أو أكثر.</div>'; return; }
      if (I + T > 100) { out.innerHTML = '<div class="error">مجموع نسب التأمين والضريبة يتجاوز ١٠٠٪ من الراتب.</div>'; return; }

      const insAmt = (G * I) / 100;
      const taxAmt = (G * T) / 100;
      const total = insAmt + taxAmt + O;
      const net = G - total;
      if (net < 0) { out.innerHTML = '<div class="error">الخصومات أكبر من الراتب الإجمالي.</div>'; return; }

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الراتب الصافي</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(net)}</div>
          <div class="r-stats">
            <span>الراتب الإجمالي: <b>${fmt(G)}</b></span>
            <span>التأمين الاجتماعي: <b>${fmt(insAmt)}</b></span>
            <span>ضريبة الدخل: <b>${fmt(taxAmt)}</b></span>
            <span>خصومات أخرى: <b>${fmt(O)}</b></span>
            <span>إجمالي الخصومات: <b>${fmt(total)}</b> (${fmt(G ? (total / G) * 100 : 0, 1)}٪ من الراتب)</span>
            <span>الصافي السنوي (١٢ شهرًا): <b>${fmt(net * 12)}</b></span>
          </div>
        </div>`;
    }

    [gross, ins, tax, other].forEach((x) => x.addEventListener('input', run));
  },
};
