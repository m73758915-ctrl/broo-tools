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
        <div class="panel-title"><span class="step">١</span> ماذا تريد أن تحسب؟</div>
        <div class="seg" id="mode">
          <button type="button" data-m="sell" class="is-active">من سعر البيع</button>
          <button type="button" data-m="price">السعر لهامش معيّن</button>
        </div>
        <div class="row-2" style="margin-top:18px">
          <div class="field">
            <label for="c">التكلفة</label>
            <input id="c" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 100">
          </div>
          <div class="field" id="f2">
            <label for="p">سعر البيع</label>
            <input id="p" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 150">
          </div>
        </div>
        <div class="out"></div>
      </section>`));

    const modeBar = ws.querySelector('#mode');
    const f2 = ws.querySelector('#f2');
    const c = ws.querySelector('#c');
    const p = ws.querySelector('#p');
    const out = ws.querySelector('.out');
    let mode = 'sell';

    function switchMode(m) {
      mode = m;
      modeBar.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b.dataset.m === m));
      if (m === 'sell') {
        f2.innerHTML = '<label for="p">سعر البيع</label><input id="p" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 150">';
      } else {
        f2.innerHTML = '<label for="p">هامش الربح المطلوب ٪</label><input id="p" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 30">';
      }
      const np = ws.querySelector('#p');
      np.addEventListener('input', run);
      run();
    }

    modeBar.querySelectorAll('button').forEach((b) => { b.onclick = () => switchMode(b.dataset.m); });

    function run() {
      const C = num(c.value);
      const P = num(ws.querySelector('#p').value);
      if (C === null || P === null) { out.replaceChildren(); return; }
      if (C < 0 || P < 0) { out.innerHTML = '<div class="error">القيم لا تكون سالبة.</div>'; return; }

      if (mode === 'sell') {
        const profit = P - C;
        const margin = P > 0 ? (profit / P) * 100 : 0;
        const markup = C > 0 ? (profit / C) * 100 : 0;
        out.innerHTML = `
          <div class="result">
            <div class="r-head">${icon('check', 17)} ${profit >= 0 ? 'ربح' : 'خسارة'}</div>
            <div style="font-size:32px;font-weight:700;color:${profit >= 0 ? '#a9f4e4' : '#ffc6c6'};line-height:1.3;direction:ltr;text-align:right">${fmt(profit)}</div>
            <div class="r-stats">
              <span>هامش الربح من سعر البيع: <b>${fmt(margin)}٪</b></span>
              <span>نسبة الزيادة على التكلفة: <b>${fmt(markup)}٪</b></span>
              <span>التكلفة: <b>${fmt(C)}</b> — سعر البيع: <b>${fmt(P)}</b></span>
              <span>لو أردت هامش ٢٠٪ على هذا السعر: <b>${fmt(P * 0.2)}</b> ربحًا</span>
            </div>
          </div>`;
        return;
      }

      if (P >= 100) { out.innerHTML = '<div class="error">هامش الربح يجب أن يكون أقل من ١٠٠٪.</div>'; return; }
      const price = C / (1 - P / 100);
      const profit = price - C;
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} سعر البيع المطلوب</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(price)}</div>
          <div class="r-stats">
            <span>الربح عند هذا السعر: <b>${fmt(profit)}</b></span>
            <span>التكلفة: <b>${fmt(C)}</b> — الهامش: <b>${fmt(P)}٪</b> من سعر البيع</span>
            <span>الزيادة على التكلفة: <b>${fmt(C ? (profit / C) * 100 : 0)}٪</b></span>
          </div>
        </div>`;
    }

    c.addEventListener('input', run);
    p.addEventListener('input', run);
  },
};
