import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 4) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> معاملات المعادلة</div>
        <p class="panel-sub">ax² + bx + c = 0 — اكتب قيمة كل معامل (يمكن أن يكون سالبًا).</p>
        <div class="row-2" style="grid-template-columns:1fr 1fr 1fr">
          <div class="field">
            <label for="a">a</label>
            <input id="a" type="number" inputmode="decimal" step="any" placeholder="1">
          </div>
          <div class="field">
            <label for="b">b</label>
            <input id="b" type="number" inputmode="decimal" step="any" placeholder="0">
          </div>
          <div class="field">
            <label for="c">c</label>
            <input id="c" type="number" inputmode="decimal" step="any" placeholder="0">
          </div>
        </div>
        <div class="out"></div>
      </section>`));

    const a = ws.querySelector('#a');
    const b = ws.querySelector('#b');
    const c = ws.querySelector('#c');
    const out = ws.querySelector('.out');

    function run() {
      const A = num(a.value);
      const B = num(b.value);
      const C = num(c.value);
      if (A === null || B === null || C === null) { out.replaceChildren(); return; }
      if (A === 0) {
        if (B === 0) { out.innerHTML = '<div class="error">إذا كانت a و b صفرًا فالمعادلة ليست معادلة أصلًا.</div>'; return; }
        out.innerHTML = `<div class="error">a = 0، فالمعادلة خطية لا تربيعية. الحل: x = ${fmt(-C / B, 4)}</div>`;
        return;
      }

      const D = B * B - 4 * A * C;
      const vx = -B / (2 * A);
      const vy = A * vx * vx + B * vx + C;

      let rootsHtml = '';
      if (D > 0) {
        const r1 = (-B + Math.sqrt(D)) / (2 * A);
        const r2 = (-B - Math.sqrt(D)) / (2 * A);
        rootsHtml = `<div class="r-stats">
            <span>جذران حقيقيان: <b style="direction:ltr;display:inline-block">x₁ = ${fmt(Math.max(r1, r2))}</b></span>
            <span><b style="direction:ltr;display:inline-block">x₂ = ${fmt(Math.min(r1, r2))}</b></span>
          </div>`;
      } else if (D === 0) {
        rootsHtml = `<div class="r-stats"><span>جذر واحد مكرّر: <b style="direction:ltr;display:inline-block">x = ${fmt(vx)}</b></span></div>`;
      } else {
        const re = -B / (2 * A);
        const im = Math.sqrt(-D) / (2 * A);
        const imAbs = Math.abs(im);
        rootsHtml = `<div class="r-stats">
            <span>جذران مركّبان: <b style="direction:ltr;display:inline-block">x₁ = ${fmt(re)} + ${fmt(imAbs)}i</b></span>
            <span><b style="direction:ltr;display:inline-block">x₂ = ${fmt(re)} − ${fmt(imAbs)}i</b></span>
          </div>`;
      }

      const kind = D > 0 ? 'موجبة، جذران حقيقيان' : D === 0 ? 'صفر، جذر مكرّر' : 'سالبة، لا جذور حقيقية';
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الحل</div>
          <div style="font-size:22px;font-weight:600;line-height:1.6;direction:ltr;text-align:right">${fmt(A)}x² ${B < 0 ? '−' : '+'} ${fmt(Math.abs(B))}x ${C < 0 ? '−' : '+'} ${fmt(Math.abs(C))} = 0</div>
          ${rootsHtml}
          <div class="r-stats">
            <span>المميز Δ = <b>${fmt(D)}</b> (${kind})</span>
            <span>رأس القطع المكافئ: <b style="direction:ltr;display:inline-block">(${fmt(vx)}, ${fmt(vy)})</b></span>
            <span>يفتح ${A > 0 ? 'إلى الأعلى' : 'إلى الأسفل'}</span>
          </div>
        </div>`;
    }

    [a, b, c].forEach((x) => x.addEventListener('input', run));
  },
};
