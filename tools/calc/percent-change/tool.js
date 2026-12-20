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
        <div class="panel-title"><span class="step">١</span> القيمتان</div>
        <div class="row-2">
          <div class="field">
            <label for="old">القيمة القديمة</label>
            <input id="old" type="number" inputmode="decimal" step="any" placeholder="مثال: 250">
          </div>
          <div class="field">
            <label for="neu">القيمة الجديدة</label>
            <input id="neu" type="number" inputmode="decimal" step="any" placeholder="مثال: 300">
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('calc', 18)} احسب نسبة التغيّر</button>
          <button class="btn btn-ghost" id="clr">مسح</button>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">نسبة التغيّر = (الجديدة − القديمة) ÷ القديمة × ١٠٠. النتيجة موجبة عند الارتفاع وسالبة عند الانخفاض.</p>
      </section>`));

    const o = ws.querySelector('#old');
    const n = ws.querySelector('#neu');
    const out = ws.querySelector('.out');

    function run() {
      const a = num(o.value);
      const b = num(n.value);
      if (a === null || b === null) { out.replaceChildren(); return; }
      if (a === 0) {
        out.innerHTML = '<div class="error">القيمة القديمة صفر، فلا يمكن حساب نسبة تغيّر منها. اكتب قيمة أكبر من صفر.</div>';
        return;
      }
      const diff = b - a;
      const pct = (diff / a) * 100;
      const dir = diff > 0 ? 'ارتفاع' : diff < 0 ? 'انخفاض' : 'بلا تغيّر';
      const sign = diff > 0 ? '+' : '';
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} ${dir}</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${sign}${fmt(pct, 2)} ٪</div>
          <div class="r-stats">
            <span>مقدار التغيّر: <b>${sign}${fmt(diff, 2)}</b></span>
            <span>من <b>${fmt(a, 2)}</b> إلى <b>${fmt(b, 2)}</b></span>
            <span>الجديدة = <b>${fmt(a === 0 ? 0 : (b / a) * 100, 2)}٪</b> من القديمة</span>
          </div>
        </div>`;
    }

    o.addEventListener('input', run);
    n.addEventListener('input', run);
    ws.querySelector('#go').onclick = run;
    ws.querySelector('#clr').onclick = () => { o.value = ''; n.value = ''; out.replaceChildren(); o.focus(); };
  },
};
