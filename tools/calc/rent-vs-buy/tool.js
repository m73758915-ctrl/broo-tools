import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : null;
};
const fmt = (n, d = 0) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الإيجار</div>
        <div class="row-2">
          <div class="field">
            <label for="rent">الإيجار الشهري الآن</label>
            <input id="rent" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 500">
          </div>
          <div class="field">
            <label for="rg">زيادة الإيجار السنوية ٪</label>
            <input id="rg" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 3">
          </div>
        </div>
        <div class="panel-title" style="margin-top:18px"><span class="step">٢</span> الشراء</div>
        <div class="row-2">
          <div class="field">
            <label for="price">سعر العقار</label>
            <input id="price" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 100000">
          </div>
          <div class="field">
            <label for="down">الدفعة الأولى</label>
            <input id="down" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 20000">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="rate">فائدة القرض السنوية ٪</label>
            <input id="rate" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 6">
          </div>
          <div class="field">
            <label for="term">مدة القرض (سنوات)</label>
            <input id="term" type="number" inputmode="numeric" step="1" min="1" placeholder="مثال: 20">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="app">ارتفاع سعر العقار سنويًا ٪</label>
            <input id="app" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 3">
          </div>
          <div class="field">
            <label for="maint">صيانة سنوية ٪ من السعر</label>
            <input id="maint" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 1">
          </div>
        </div>
        <div class="field">
          <label for="years">سنوات المقارنة</label>
          <input id="years" type="number" inputmode="numeric" step="1" min="1" placeholder="مثال: 10">
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">تكلفة الشراء هنا صافية: ما دفعته نقدًا وأقساطًا وصيانة، ناقص قيمة العقار عند البيع وما بقي من القرض. الحساب لا يدخل فائدة بديلة على المال المدخور، ولا رسوم التسجيل والوسيط.</p>
      </section>`));

    const ids = ['rent', 'rg', 'price', 'down', 'rate', 'term', 'app', 'maint', 'years'];
    const f = {};
    ids.forEach((id) => { f[id] = ws.querySelector('#' + id); });
    const out = ws.querySelector('.out');

    function run() {
      const R0 = num(f.rent.value);
      const PR = num(f.price.value);
      const Y = num(f.years.value);
      if (R0 === null || PR === null || Y === null) { out.replaceChildren(); return; }

      const RG = Math.max(0, num(f.rg.value) ?? 0);
      const D = Math.max(0, num(f.down.value) ?? 0);
      const RATE = Math.max(0, num(f.rate.value) ?? 0);
      const TERM = Math.round(Math.max(1, num(f.term.value) ?? 20));
      const APP = Math.max(0, num(f.app.value) ?? 0);
      const MA = Math.max(0, num(f.maint.value) ?? 0);
      const N = Math.round(Y);

      if (R0 < 0 || PR <= 0 || D >= PR) { out.innerHTML = '<div class="error">تحقق من الأرقام: سعر العقار أكبر من صفر، والدفعة الأولى أقل من السعر.</div>'; return; }
      if (N < 1 || N > 40) { out.innerHTML = '<div class="error">سنوات المقارنة بين ١ و٤٠.</div>'; return; }

      const loan = PR - D;
      const i = RATE / 100 / 12;
      const months = TERM * 12;
      const M = i === 0 ? loan / months : (loan * i) / (1 - Math.pow(1 + i, -months));

      const balance = (k) => {
        const n = Math.min(k * 12, months);
        if (i === 0) return Math.max(0, loan - M * n);
        return Math.max(0, loan * Math.pow(1 + i, n) - M * ((Math.pow(1 + i, n) - 1) / i));
      };

      const rentAt = (year) => R0 * Math.pow(1 + RG / 100, year - 1);
      const valueAt = (year) => PR * Math.pow(1 + APP / 100, year);

      const rows = [];
      let rentTotal = 0;
      let paid = 0;
      for (let y = 1; y <= N; y++) {
        rentTotal += rentAt(y) * 12;
        paid += M * 12 * (y <= TERM ? 1 : 0);
        const maintenance = (PR * MA) / 100;
        const maintTotal = maintenance * y;
        const sale = valueAt(y);
        const bal = balance(Math.min(y, TERM));
        const buyNet = D + paid + maintTotal - (sale - bal);
        rows.push({ y, rentTotal, buyNet, sale, bal });
      }

      const last = rows[rows.length - 1];
      const diff = last.buyNet - last.rentTotal;
      const cheaper = Math.abs(diff) < 1 ? 'equal' : diff < 0 ? 'buy' : 'rent';
      const verdict = cheaper === 'equal' ? 'الطريقتان متقاربتان في التكلفة'
        : cheaper === 'buy' ? 'الشراء أقل تكلفة في هذه الفترة'
          : 'الإيجار أقل تكلفة في هذه الفترة';
      const color = cheaper === 'rent' ? '#f0dcb4' : '#a9f4e4';

      const table = `
        <table style="width:100%;border-collapse:collapse;margin-top:14px;font-size:13px">
          <thead><tr style="color:#9fb4ae">
            <th style="text-align:right;padding:6px 4px">السنة</th>
            <th style="text-align:right;padding:6px 4px">إيجار متراكم</th>
            <th style="text-align:right;padding:6px 4px">تكلفة شراء صافية</th>
          </tr></thead>
          <tbody>
          ${rows.map((r) => `<tr>
            <td style="padding:6px 4px">${r.y}</td>
            <td style="padding:6px 4px;direction:ltr;text-align:right">${fmt(r.rentTotal)}</td>
            <td style="padding:6px 4px;direction:ltr;text-align:right">${fmt(r.buyNet)}</td>
          </tr>`).join('')}
          </tbody>
        </table>`;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} ${verdict}</div>
          <div style="font-size:28px;font-weight:700;color:${color};line-height:1.35">الفرق: ${fmt(Math.abs(diff))} بعد ${N} سنة</div>
          <div class="r-stats">
            <span>إجمالي الإيجار المدفوع: <b>${fmt(last.rentTotal)}</b></span>
            <span>القسط الشهري للقرض: <b>${fmt(M, 2)}</b> على ${TERM} سنة</span>
            <span>ما دفعته للشراء نقدًا وأقساطًا وصيانة: <b>${fmt(D + M * 12 * Math.min(N, TERM) + (PR * MA / 100) * N)}</b></span>
            <span>قيمة العقار بعد ${N} سنة: <b>${fmt(last.sale)}</b></span>
            <span>ما بقي من القرض وقتها: <b>${fmt(last.bal)}</b></span>
            <span>تكلفة الشراء الصافية: <b>${fmt(last.buyNet)}</b></span>
          </div>
          ${table}
        </div>`;
    }

    ids.forEach((id) => f[id].addEventListener('input', run));
  },
};
