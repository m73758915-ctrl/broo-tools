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
        <div class="panel-title"><span class="step">١</span> استهلاكك</div>
        <div class="row-2">
          <div class="field">
            <label for="kwh">الاستهلاك الشهري (كيلوواط ساعة)</label>
            <input id="kwh" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 350">
          </div>
          <div class="field">
            <label for="fixed">الرسوم الثابتة</label>
            <input id="fixed" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 20">
          </div>
        </div>
        <div class="field">
          <label for="tax">ضريبة أو رسوم إضافية ٪</label>
          <input id="tax" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 0">
        </div>
        <div class="panel-title" style="margin-top:18px"><span class="step">٢</span> شرائح الشركة</div>
        <p class="panel-sub">كل صف: حتى أي استهلاك تنتهي الشريحة، وسعر الكيلوواط فيها. اترك «حتى» فارغًا في الصف الأخير ليأخذ بقية الاستهلاك.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;font-size:12.5px;color:#9fb4ae;margin-bottom:8px">
          <span>حتى (كيلوواط ساعة)</span><span>سعر الكيلوواط</span><span style="width:32px"></span>
        </div>
        <div id="rows" style="display:flex;flex-direction:column;gap:8px"></div>
        <div class="actions">
          <button class="btn btn-ghost btn-sm" id="add" type="button">${icon('check', 16)} إضافة شريحة</button>
        </div>
        <div class="out" style="margin-top:16px"></div>
      </section>`));

    const rows = ws.querySelector('#rows');
    const out = ws.querySelector('.out');

    function addRow(limit = '', price = '') {
      const row = el(`
        <div class="frow" style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:center">
          <input class="lim" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 200" value="${limit}" style="min-width:0">
          <input class="pr" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 0.5" value="${price}" style="min-width:0">
          <button class="btn-icon danger" type="button" title="حذف الشريحة" aria-label="حذف الشريحة">${icon('x', 14)}</button>
        </div>`);
      row.querySelector('.lim').addEventListener('input', run);
      row.querySelector('.pr').addEventListener('input', run);
      row.querySelector('button').onclick = () => {
        if (rows.children.length === 1) { row.querySelector('.lim').value = ''; row.querySelector('.pr').value = ''; run(); return; }
        row.remove();
        run();
      };
      rows.appendChild(row);
    }

    const kwh = ws.querySelector('#kwh');
    const fixed = ws.querySelector('#fixed');
    const tax = ws.querySelector('#tax');

    function run() {
      const U = num(kwh.value);
      if (U === null) { out.replaceChildren(); return; }
      if (U < 0) { out.innerHTML = '<div class="error">الاستهلاك لا يكون سالبًا.</div>'; return; }

      const tiers = [...rows.children].map((r) => ({
        lim: num(r.querySelector('.lim').value),
        price: num(r.querySelector('.pr').value),
      })).filter((t) => t.price !== null && t.price >= 0 && (t.lim === null || t.lim > 0));

      if (!tiers.length) { out.innerHTML = '<div class="notice">أدخل شريحة واحدة على الأقل: سعر الكيلوواط، وحدّ الشريحة إن وُجد.</div>'; return; }

      // ترتيب تصاعدي، والحدّ الفارغ (آخر شريحة) في النهاية
      tiers.sort((a, b) => (a.lim === null ? Infinity : a.lim) - (b.lim === null ? Infinity : b.lim));

      let prev = 0;
      let energy = 0;
      const lines = [];
      for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i];
        const top = t.lim === null ? U : Math.min(U, t.lim);
        const used = Math.max(0, top - prev);
        if (used > 0) {
          const cost = used * t.price;
          energy += cost;
          lines.push(`<span>من <b>${fmt(prev, 0)}</b> إلى <b>${fmt(prev + used, 0)}</b> كيلوواط: ${fmt(used, 0)} × ${fmt(t.price, 4)} = <b>${fmt(cost)}</b></span>`);
        }
        prev = t.lim === null ? U : Math.max(prev, t.lim);
        if (prev >= U) break;
      }

      if (prev < U) {
        out.innerHTML = '<div class="error">الشرائح لا تغطي كامل الاستهلاك. أضف شريحة أخيرة بلا حدّ أعلى (اترك «حتى» فارغًا).</div>';
        return;
      }

      const F = Math.max(0, num(fixed.value) ?? 0);
      const X = Math.max(0, num(tax.value) ?? 0);
      const subtotal = energy + F;
      const taxAmt = (subtotal * X) / 100;
      const total = subtotal + taxAmt;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} قيمة الفاتورة</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(total)}</div>
          <div class="r-stats">
            <span>قيمة الاستهلاك: <b>${fmt(energy)}</b></span>
            <span>الرسوم الثابتة: <b>${fmt(F)}</b></span>
            <span>الضريبة (${fmt(X, 1)}٪): <b>${fmt(taxAmt)}</b></span>
            <span>متوسط سعر الكيلوواط: <b>${fmt(U ? energy / U : 0, 4)}</b></span>
            ${lines.join('')}
          </div>
        </div>`;
    }

    ws.querySelector('#add').onclick = () => { addRow(); run(); };
    [kwh, fixed, tax].forEach((x) => x.addEventListener('input', run));
    addRow(); addRow(); addRow();
  },
};
