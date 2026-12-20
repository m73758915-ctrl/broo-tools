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
        <div class="panel-title"><span class="step">١</span> ما أنجزته حتى الآن</div>
        <div class="row-2">
          <div class="field">
            <label for="cur">درجتك في الأعمال المنجزة ٪</label>
            <input id="cur" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 60">
          </div>
          <div class="field">
            <label for="w">وزن الأعمال المنجزة ٪</label>
            <input id="w" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 40">
          </div>
        </div>
        <div class="field">
          <label for="target">العلامة التي تريدها في المادة ٪</label>
          <input id="target" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 50 — أو 80 للتفوق">
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">النتيجة تفترض أن الامتحان النهائي هو الباقي فقط، وأن درجتك السابقة نسبة مئوية كاملة من وزنها.</p>
      </section>`));

    const cur = ws.querySelector('#cur');
    const w = ws.querySelector('#w');
    const target = ws.querySelector('#target');
    const out = ws.querySelector('.out');

    function run() {
      const C = num(cur.value);
      const W = num(w.value);
      const T = num(target.value);
      if (C === null || W === null || T === null) { out.replaceChildren(); return; }
      if (W < 0 || W > 100) { out.innerHTML = '<div class="error">وزن الأعمال المنجزة يجب أن يكون بين ٠ و١٠٠.</div>'; return; }
      if (C < 0 || T < 0) { out.innerHTML = '<div class="error">الدرجات لا تكون سالبة.</div>'; return; }

      const rest = 100 - W;
      const earned = (C * W) / 100;
      if (rest === 0) {
        out.innerHTML = `<div class="result"><div class="r-head">${icon('check', 17)} لا امتحان نهائي</div><div class="r-stats"><span>وزن الأعمال المنجزة ١٠٠٪، فدرجتك النهائية هي <b>${fmt(C)}٪</b>.</span></div></div>`;
        return;
      }
      const need = ((T - earned) * 100) / rest;
      let verdict;
      let color = '#a9f4e4';
      if (need <= 0) { verdict = 'مضمونة: جمعت ما يكفي دون الامتحان النهائي'; }
      else if (need > 100) { verdict = 'غير ممكنة: تحتاج أكثر من ١٠٠٪ في الامتحان النهائي'; color = '#ffc6c6'; }
      else if (need > 90) { verdict = 'صعبة لكن ممكنة'; color = '#f0dcb4'; }
      else { verdict = 'ممكنة'; }

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} تحتاج في الامتحان النهائي</div>
          <div style="font-size:32px;font-weight:700;color:${color};line-height:1.3;direction:ltr;text-align:right">${fmt(Math.max(0, need))}٪</div>
          <div class="r-stats">
            <span>${verdict}</span>
            <span>ما جمعته من وزن الأعمال: <b>${fmt(earned)}</b> من أصل <b>${fmt(W)}</b></span>
            <span>وزن الامتحان النهائي: <b>${fmt(rest)}٪</b></span>
            <span>لو أخذت صفرًا في النهائي: <b>${fmt(earned)}٪</b></span>
            <span>لو أخذت ١٠٠٪ في النهائي: <b>${fmt(earned + rest)}٪</b></span>
          </div>
        </div>`;
    }

    [cur, w, target].forEach((x) => x.addEventListener('input', run));
  },
};
