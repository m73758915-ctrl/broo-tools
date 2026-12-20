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
        <div class="panel-title"><span class="step">١</span> وزنك ويومك</div>
        <div class="row-2">
          <div class="field">
            <label for="w">الوزن (كيلوغرام)</label>
            <input id="w" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 70">
          </div>
          <div class="field">
            <label for="ex">دقائق النشاط الرياضي يوميًا</label>
            <input id="ex" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 30">
          </div>
        </div>
        <div class="field">
          <label for="cl">الجو</label>
          <select id="cl">
            <option value="normal">معتدل</option>
            <option value="hot">حار ورطب</option>
          </select>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">تقدير عام للبالغين الأصحاء: ٣٣ مل لكل كيلوغرام، مع زيادة ٤٠٠ مل لكل نصف ساعة رياضة، و١٠٪ في الجو الحار. من لديه حالة قلب أو كلى يستشير طبيبه.</p>
      </section>`));

    const w = ws.querySelector('#w');
    const ex = ws.querySelector('#ex');
    const cl = ws.querySelector('#cl');
    const out = ws.querySelector('.out');

    function run() {
      const W = num(w.value);
      if (W === null) { out.replaceChildren(); return; }
      if (W <= 0) { out.innerHTML = '<div class="error">الوزن يجب أن يكون أكبر من صفر.</div>'; return; }
      const E = Math.max(0, num(ex.value) ?? 0);
      if (E < 0) { out.innerHTML = '<div class="error">الدقائق لا تكون سالبة.</div>'; return; }

      const base = W * 33;
      const sport = (E / 30) * 400;
      let ml = base + sport;
      if (cl.value === 'hot') ml *= 1.1;
      const liters = ml / 1000;
      const cups = ml / 250;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} حاجتك اليومية</div>
          <div style="display:flex;gap:26px;flex-wrap:wrap">
            <div>
              <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr">${fmt(liters, 2)}</div>
              <div class="dim" style="font-size:12.5px">لتر</div>
            </div>
            <div>
              <div style="font-size:32px;font-weight:700;line-height:1.3;direction:ltr">${fmt(cups, 0)}</div>
              <div class="dim" style="font-size:12.5px">كوب (٢٥٠ مل)</div>
            </div>
          </div>
          <div class="r-stats">
            <span>الحاجة الأساسية: <b>${fmt(base, 0)}</b> مل</span>
            <span>زيادة الرياضة: <b>${fmt(sport, 0)}</b> مل</span>
            <span>إجمالي بالمليلتر: <b>${fmt(ml, 0)}</b> مل</span>
            <span>موزّعة على ٨ مرات: <b>${fmt(ml / 8, 0)}</b> مل في المرة</span>
          </div>
        </div>`;
    }

    [w, ex].forEach((x) => x.addEventListener('input', run));
    cl.addEventListener('change', run);
  },
};
