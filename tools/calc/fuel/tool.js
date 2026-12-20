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
        <div class="panel-title"><span class="step">١</span> السيارة والرحلة</div>
        <div class="seg" id="mode">
          <button type="button" data-m="l100" class="is-active">الاستهلاك: لتر لكل 100 كم</button>
          <button type="button" data-m="kml">الاستهلاك: كم لكل لتر</button>
        </div>
        <div class="row-2" style="margin-top:16px">
          <div class="field">
            <label id="lc" for="cons">لتر لكل 100 كم</label>
            <input id="cons" type="number" inputmode="decimal" step="any" placeholder="مثال: 7.5">
          </div>
          <div class="field">
            <label for="dist">المسافة (كم)</label>
            <input id="dist" type="number" inputmode="decimal" step="any" placeholder="مثال: 320">
          </div>
        </div>
        <div class="field">
          <label for="price">سعر اللتر (اختياري)</label>
          <input id="price" type="number" inputmode="decimal" step="any" placeholder="مثال: 6.5">
        </div>
        <div class="out"></div>
      </section>`));

    const cons = ws.querySelector('#cons');
    const dist = ws.querySelector('#dist');
    const price = ws.querySelector('#price');
    const lc = ws.querySelector('#lc');
    const out = ws.querySelector('.out');
    let mode = 'l100';

    ws.querySelectorAll('#mode button').forEach((btn) => {
      btn.onclick = () => {
        mode = btn.dataset.m;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === btn));
        lc.textContent = mode === 'l100' ? 'لتر لكل 100 كم' : 'كم لكل لتر';
        run();
      };
    });

    function run() {
      const C = num(cons.value);
      const D = num(dist.value);
      const P = num(price.value);
      if (C === null || D === null) { out.replaceChildren(); return; }
      if (C <= 0 || D < 0 || (P !== null && P < 0)) { out.innerHTML = '<div class="error">الاستهلاك يجب أن يكون أكبر من صفر، والمسافة والسعر غير سالبين.</div>'; return; }

      const per100 = mode === 'l100' ? C : 100 / C;
      const liters = (D / 100) * per100;
      const cost = P === null ? null : liters * P;
      const perKm = D ? liters / D : 0;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الوقود المطلوب</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(liters, 2)} <span style="font-size:15px;color:#9fb4ae">لتر</span></div>
          <div class="r-stats">
            <span>الاستهلاك: <b>${fmt(per100, 2)}</b> لتر/100 كم — أي <b>${fmt(100 / per100, 2)}</b> كم لكل لتر</span>
            <span>المسافة: <b>${fmt(D, 2)}</b> كم</span>
            <span>التكلفة لكل كم: <b>${P === null ? 'أدخل سعر اللتر' : fmt(perKm * P, 3)}</b></span>
            ${cost === null ? '' : `<span>تكلفة الرحلة: <b>${fmt(cost, 2)}</b></span>`}
            ${cost === null ? '' : `<span>تكلفة 100 كم: <b>${fmt(per100 * P, 2)}</b></span>`}
          </div>
        </div>`;
    }

    [cons, dist, price].forEach((x) => x.addEventListener('input', run));
  },
};
