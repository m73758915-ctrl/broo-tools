import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 2) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

function classify(bmi) {
  if (bmi < 18.5) return { name: 'نقص في الوزن', color: '#f0dcb4' };
  if (bmi < 25) return { name: 'وزن طبيعي', color: '#a9f4e4' };
  if (bmi < 30) return { name: 'زيادة في الوزن', color: '#f0dcb4' };
  if (bmi < 35) return { name: 'سمنة من الدرجة الأولى', color: '#ffc6c6' };
  if (bmi < 40) return { name: 'سمنة من الدرجة الثانية', color: '#ffc6c6' };
  return { name: 'سمنة مفرطة', color: '#ffc6c6' };
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الطول والوزن</div>
        <div class="row-2">
          <div class="field">
            <label for="w">الوزن (كيلوغرام)</label>
            <input id="w" type="number" inputmode="decimal" step="any" placeholder="مثال: 72">
          </div>
          <div class="field">
            <label for="h">الطول (سنتيمتر)</label>
            <input id="h" type="number" inputmode="decimal" step="any" placeholder="مثال: 175">
          </div>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">المؤشر تقدير عام للبالغين، ولا يصلح للأطفال ولا للحوامل ولا للرياضيين ذوي العضلات الكبيرة. القرار الصحي يبقى للطبيب.</p>
      </section>`));

    const w = ws.querySelector('#w');
    const h = ws.querySelector('#h');
    const out = ws.querySelector('.out');

    function run() {
      const W = num(w.value);
      const H = num(h.value);
      if (W === null || H === null) { out.replaceChildren(); return; }
      if (W <= 0 || H <= 0) { out.innerHTML = '<div class="error">الوزن والطول يجب أن يكونا أكبر من صفر.</div>'; return; }
      const m = H / 100;
      const bmi = W / (m * m);
      const c = classify(bmi);
      const lo = 18.5 * m * m;
      const hi = 24.9 * m * m;
      const diff = W < lo ? lo - W : W > hi ? W - hi : 0;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} مؤشر كتلة الجسم</div>
          <div style="display:flex;gap:22px;flex-wrap:wrap;align-items:baseline">
            <div style="font-size:34px;font-weight:700;color:#a9f4e4;line-height:1.2;direction:ltr">${fmt(bmi, 1)}</div>
            <div style="font-size:16px;font-weight:600;color:${c.color}">${c.name}</div>
          </div>
          <div class="r-stats">
            <span>الوزن الصحي لطولك: <b>${fmt(lo, 1)}</b> – <b>${fmt(hi, 1)}</b> كغ</span>
            ${diff ? `<span>${W < lo ? 'تحتاج زيادة' : 'تحتاج خسارة'} نحو <b>${fmt(diff, 1)}</b> كغ للوصول إلى المدى الصحي</span>` : '<span>وزنك داخل المدى الصحي</span>'}
            <span>الطول: <b>${fmt(H, 0)}</b> سم — الوزن: <b>${fmt(W, 1)}</b> كغ</span>
          </div>
        </div>`;
    }

    w.addEventListener('input', run);
    h.addEventListener('input', run);
  },
};
