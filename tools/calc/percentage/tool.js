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
        <div class="panel-title"><span class="step">١</span> اختر نوع الحساب</div>
        <div class="seg" id="mode">
          <button type="button" data-m="of" class="is-active">نسبة ٪ من عدد</button>
          <button type="button" data-m="is">عدد يمثّل كم ٪</button>
          <button type="button" data-m="change">زيادة أو نقصان بنسبة</button>
        </div>
        <div class="row-2" style="margin-top:18px">
          <div class="field">
            <label id="la" for="a">النسبة ٪</label>
            <input id="a" type="number" inputmode="decimal" step="any" placeholder="مثال: 15">
          </div>
          <div class="field">
            <label id="lb" for="b">العدد</label>
            <input id="b" type="number" inputmode="decimal" step="any" placeholder="مثال: 200">
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('calc', 18)} احسب</button>
          <button class="btn btn-ghost" id="clr">مسح</button>
        </div>
        <div class="out"></div>
      </section>`));

    const a = ws.querySelector('#a');
    const b = ws.querySelector('#b');
    const la = ws.querySelector('#la');
    const lb = ws.querySelector('#lb');
    const out = ws.querySelector('.out');
    let mode = 'of';

    const LABELS = {
      of: ['النسبة ٪', 'العدد'],
      is: ['العدد (الجزء)', 'العدد (الكل)'],
      change: ['نسبة التغيّر ٪', 'العدد الأصلي'],
    };

    ws.querySelectorAll('#mode button').forEach((btn) => {
      btn.onclick = () => {
        mode = btn.dataset.m;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === btn));
        la.textContent = LABELS[mode][0];
        lb.textContent = LABELS[mode][1];
        run();
      };
    });

    ws.querySelector('#clr').onclick = () => {
      a.value = '';
      b.value = '';
      out.replaceChildren();
      a.focus();
    };

    function big(value, unit, note) {
      return `
        <div class="result">
          <div class="r-head">${icon('check', 17)} النتيجة</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${value}${unit ? ' ' + unit : ''}</div>
          ${note ? `<div class="r-stats">${note}</div>` : ''}
        </div>`;
    }

    function run() {
      const A = num(a.value);
      const B = num(b.value);
      if (A === null || B === null) { out.replaceChildren(); return; }

      if (mode === 'of') {
        const r = (A / 100) * B;
        out.innerHTML = big(fmt(r, 4), '', `<span>${fmt(A, 2)}٪ من ${fmt(B, 2)} = <b>${fmt(r, 4)}</b></span>`);
        return;
      }
      if (mode === 'is') {
        if (B === 0) { out.innerHTML = '<div class="error">لا يمكن القسمة على صفر. اكتب عددًا غير صفر في الخانة الثانية.</div>'; return; }
        const p = (A / B) * 100;
        out.innerHTML = big(fmt(p, 2), '٪', `<span>${fmt(A, 2)} من ${fmt(B, 2)} = <b>${fmt(p, 2)}٪</b></span>`);
        return;
      }
      const inc = B * (1 + A / 100);
      const dec = B * (1 - A / 100);
      out.innerHTML = big(fmt(inc, 4), '', `
        <span>بعد الزيادة <b>${fmt(A, 2)}٪</b>: ${fmt(inc, 4)}</span>
        <span>بعد النقصان <b>${fmt(A, 2)}٪</b>: ${fmt(dec, 4)}</span>
        <span>مقدار التغيّر: <b>${fmt(Math.abs(B * A / 100), 4)}</b></span>`);
    }

    a.addEventListener('input', run);
    b.addEventListener('input', run);
    ws.querySelector('#go').onclick = run;
  },
};
