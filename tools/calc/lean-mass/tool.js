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
        <div class="panel-title"><span class="step">١</span> قياساتك</div>
        <div class="row-2">
          <div class="field">
            <label for="w">الوزن (كيلوغرام)</label>
            <input id="w" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 80">
          </div>
          <div class="field">
            <label for="h">الطول (سنتيمتر)</label>
            <input id="h" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 180">
          </div>
        </div>
        <div class="field">
          <label for="s">الجنس</label>
          <select id="s">
            <option value="m">ذكر</option>
            <option value="f">أنثى</option>
          </select>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">التقدير بمعادلة بوير المبنية على الوزن والطول فقط، فهدفه تقريبي. القياس الدقيق يحتاج جهاز تحليل مكوّنات الجسم.</p>
      </section>`));

    const w = ws.querySelector('#w');
    const h = ws.querySelector('#h');
    const s = ws.querySelector('#s');
    const out = ws.querySelector('.out');

    function run() {
      const W = num(w.value);
      const H = num(h.value);
      if (W === null || H === null) { out.replaceChildren(); return; }
      if (W <= 0 || H <= 0) { out.innerHTML = '<div class="error">الوزن والطول يجب أن يكونا أكبر من صفر.</div>'; return; }

      const lbm = s.value === 'm' ? 0.407 * W + 0.267 * H - 19.2 : 0.252 * W + 0.473 * H - 48.3;
      if (lbm <= 0 || lbm >= W) {
        out.innerHTML = '<div class="error">الأرقام خارج المدى المعتاد لهذه المعادلة. تحقق من الوزن والطول.</div>';
        return;
      }
      const fat = W - lbm;
      const pct = (fat / W) * 100;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} تقدير تكوين الجسم</div>
          <div style="display:flex;gap:26px;flex-wrap:wrap">
            <div>
              <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr">${fmt(lbm)}</div>
              <div class="dim" style="font-size:12.5px">كتلة صافية (كغ)</div>
            </div>
            <div>
              <div style="font-size:32px;font-weight:700;line-height:1.3;direction:ltr">${fmt(fat)}</div>
              <div class="dim" style="font-size:12.5px">دهون (كغ)</div>
            </div>
            <div>
              <div style="font-size:32px;font-weight:700;line-height:1.3;direction:ltr">${fmt(pct)}٪</div>
              <div class="dim" style="font-size:12.5px">نسبة الدهون</div>
            </div>
          </div>
          <div class="r-stats">
            <span>الوزن: <b>${fmt(W)}</b> كغ — الطول: <b>${fmt(H, 0)}</b> سم</span>
            <span>نصيب الكتلة الصافية من وزنك: <b>${fmt((lbm / W) * 100)}٪</b></span>
            <span>الوزن عند ١٥٪ دهون (بتثبيت الكتلة الصافية): <b>${fmt(lbm / 0.85)}</b> كغ</span>
          </div>
        </div>`;
    }

    [w, h].forEach((x) => x.addEventListener('input', run));
    s.addEventListener('change', run);
  },
};
