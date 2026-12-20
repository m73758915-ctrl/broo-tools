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
        <div class="panel-title"><span class="step">١</span> السعر والخصم</div>
        <div class="seg" id="mode">
          <button type="button" data-m="pct" class="is-active">خصم بنسبة ٪</button>
          <button type="button" data-m="amt">خصم بمبلغ</button>
        </div>
        <div class="row-2" style="margin-top:18px">
          <div class="field">
            <label for="price">السعر الأصلي</label>
            <input id="price" type="number" inputmode="decimal" step="any" placeholder="مثال: 180">
          </div>
          <div class="field">
            <label id="ld" for="disc">نسبة الخصم ٪</label>
            <input id="disc" type="number" inputmode="decimal" step="any" placeholder="مثال: 25">
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('calc', 18)} احسب السعر بعد الخصم</button>
          <button class="btn btn-ghost" id="clr">مسح</button>
        </div>
        <div class="out"></div>
      </section>`));

    const price = ws.querySelector('#price');
    const disc = ws.querySelector('#disc');
    const ld = ws.querySelector('#ld');
    const out = ws.querySelector('.out');
    let mode = 'pct';

    ws.querySelectorAll('#mode button').forEach((btn) => {
      btn.onclick = () => {
        mode = btn.dataset.m;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === btn));
        ld.textContent = mode === 'pct' ? 'نسبة الخصم ٪' : 'مبلغ الخصم';
        run();
      };
    });

    function run() {
      const p = num(price.value);
      const d = num(disc.value);
      if (p === null || d === null) { out.replaceChildren(); return; }
      if (p < 0) { out.innerHTML = '<div class="error">السعر لا يكون سالبًا.</div>'; return; }

      const cut = mode === 'pct' ? (p * d) / 100 : d;
      if (cut > p) {
        out.innerHTML = `<div class="error">الخصم (${fmt(cut, 2)}) أكبر من السعر الأصلي (${fmt(p, 2)}). تحقّق من الأرقام.</div>`;
        return;
      }
      const final = p - cut;
      const pct = p === 0 ? 0 : (cut / p) * 100;
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} السعر بعد الخصم</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(final, 2)}</div>
          <div class="r-stats">
            <span>السعر الأصلي: <b>${fmt(p, 2)}</b></span>
            <span>مقدار الخصم: <b>${fmt(cut, 2)}</b></span>
            <span>نسبة الخصم: <b>${fmt(pct, 2)}٪</b></span>
            <span>وفّرت: <b>${fmt(cut, 2)}</b></span>
          </div>
        </div>`;
    }

    price.addEventListener('input', run);
    disc.addEventListener('input', run);
    ws.querySelector('#go').onclick = run;
    ws.querySelector('#clr').onclick = () => { price.value = ''; disc.value = ''; out.replaceChildren(); price.focus(); };
  },
};
