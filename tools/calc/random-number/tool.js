import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?\d+$/.test(s)) return null;
  return Number(s);
};

function randInt(min, max) {
  const range = max - min + 1;
  const buf = new Uint32Array(1);
  const limit = Math.floor(4294967296 / range) * range;
  let x;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return min + (x % range);
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> النطاق</div>
        <div class="row-2">
          <div class="field">
            <label for="min">من</label>
            <input id="min" type="number" inputmode="numeric" step="1" value="1">
          </div>
          <div class="field">
            <label for="to">إلى</label>
            <input id="to" type="number" inputmode="numeric" step="1" value="100">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="count">كم رقمًا تريد؟</label>
            <input id="count" type="number" inputmode="numeric" step="1" min="1" value="1">
          </div>
          <div class="field">
            <label style="display:flex;align-items:center;gap:9px;cursor:pointer;padding-top:10px">
              <input id="uniq" type="checkbox" style="width:auto">
              <span>بدون تكرار</span>
            </label>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('sparkle', 18)} أنشئ أرقامًا</button>
        </div>
        <div class="out"></div>
      </section>`));

    const min = ws.querySelector('#min');
    const to = ws.querySelector('#to');
    const count = ws.querySelector('#count');
    const uniq = ws.querySelector('#uniq');
    const out = ws.querySelector('.out');

    ws.querySelector('#go').onclick = () => {
      let a = num(min.value);
      let b = num(to.value);
      const c = num(count.value);
      if (a === null || b === null || c === null) { toast('اكتب أرقامًا صحيحة في كل الخانات.', 'err'); return; }
      if (a > b) [a, b] = [b, a];
      if (c < 1) { toast('عدد الأرقام يجب أن يكون 1 على الأقل.', 'err'); return; }
      const size = b - a + 1;
      if (c > size && uniq.checked) {
        out.innerHTML = `<div class="error">النطاق فيه ${size} رقمًا فقط، لا يمكن اختيار ${c} بدون تكرار. وسّع النطاق أو قلّل العدد.</div>`;
        return;
      }
      if (c > 5000) { toast('أقصى عدد في المرة الواحدة 5000 رقم.', 'err'); return; }

      const res = [];
      if (uniq.checked) {
        const pool = new Set();
        while (pool.size < c) pool.add(randInt(a, b));
        res.push(...pool);
      } else {
        for (let i = 0; i < c; i++) res.push(randInt(a, b));
      }

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} النتيجة</div>
          ${c === 1
            ? `<div style="font-size:38px;font-weight:700;color:#a9f4e4;line-height:1.2;direction:ltr;text-align:right">${res[0]}</div>`
            : `<div style="display:flex;flex-wrap:wrap;gap:8px">${res.map((n) => `<span style="padding:7px 13px;border-radius:10px;background:rgba(53,230,196,.1);border:1px solid rgba(53,230,196,.25);font-size:15px;direction:ltr">${n}</span>`).join('')}</div>`}
          <div class="r-stats"><span>النطاق: <b style="direction:ltr;display:inline-block">${a} – ${b}</b></span><span>العدد: <b>${c}</b>${uniq.checked ? ' بدون تكرار' : ''}</span></div>
        </div>`;
    };
  },
};
