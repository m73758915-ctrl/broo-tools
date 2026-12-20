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
          <button type="button" data-m="add" class="is-active">إضافة الضريبة إلى مبلغ</button>
          <button type="button" data-m="extract">استخراج الضريبة من سعر شامل</button>
        </div>
        <div class="row-2" style="margin-top:18px">
          <div class="field">
            <label id="la" for="amount">المبلغ قبل الضريبة</label>
            <input id="amount" type="number" inputmode="decimal" step="any" placeholder="مثال: 500">
          </div>
          <div class="field">
            <label for="rate">نسبة الضريبة ٪</label>
            <input id="rate" type="number" inputmode="decimal" step="any" value="15">
          </div>
        </div>
        <div class="seg" id="quick">
          <button type="button" data-p="5">5٪</button>
          <button type="button" data-p="10">10٪</button>
          <button type="button" data-p="15" class="is-active">15٪</button>
          <button type="button" data-p="17">17٪</button>
        </div>
        <div class="out" style="margin-top:6px"></div>
      </section>`));

    const amount = ws.querySelector('#amount');
    const rate = ws.querySelector('#rate');
    const la = ws.querySelector('#la');
    const out = ws.querySelector('.out');
    let mode = 'add';

    ws.querySelectorAll('#mode button').forEach((btn) => {
      btn.onclick = () => {
        mode = btn.dataset.m;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === btn));
        la.textContent = mode === 'add' ? 'المبلغ قبل الضريبة' : 'السعر شامل الضريبة';
        run();
      };
    });
    ws.querySelectorAll('#quick button').forEach((btn) => {
      btn.onclick = () => {
        rate.value = btn.dataset.p;
        ws.querySelectorAll('#quick button').forEach((x) => x.classList.toggle('is-active', x === btn));
        run();
      };
    });

    function run() {
      const a = num(amount.value);
      const r = num(rate.value);
      if (a === null || r === null) { out.replaceChildren(); return; }
      if (a < 0 || r < 0) { out.innerHTML = '<div class="error">القيم لا تكون سالبة.</div>'; return; }

      let net, tax, total;
      if (mode === 'add') {
        net = a;
        tax = (a * r) / 100;
        total = a + tax;
      } else {
        total = a;
        net = a / (1 + r / 100);
        tax = total - net;
      }
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} ${mode === 'add' ? 'السعر شامل الضريبة' : 'المبلغ قبل الضريبة'}</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(mode === 'add' ? total : net, 2)}</div>
          <div class="r-stats">
            <span>قبل الضريبة: <b>${fmt(net, 2)}</b></span>
            <span>الضريبة (${fmt(r, 2)}٪): <b>${fmt(tax, 2)}</b></span>
            <span>شامل الضريبة: <b>${fmt(total, 2)}</b></span>
          </div>
        </div>`;
    }

    amount.addEventListener('input', run);
    rate.addEventListener('input', () => {
      ws.querySelectorAll('#quick button').forEach((x) => x.classList.toggle('is-active', Number(x.dataset.p) === num(rate.value)));
      run();
    });
  },
};
