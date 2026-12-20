import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 2) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

// تحويل النسبة المئوية إلى نقاط ورمز تقدير (سلّم أمريكي شائع)
function points(p) {
  if (p >= 93) return [4.0, 'A'];
  if (p >= 90) return [3.7, 'A−'];
  if (p >= 87) return [3.3, 'B+'];
  if (p >= 83) return [3.0, 'B'];
  if (p >= 80) return [2.7, 'B−'];
  if (p >= 77) return [2.3, 'C+'];
  if (p >= 73) return [2.0, 'C'];
  if (p >= 70) return [1.7, 'C−'];
  if (p >= 67) return [1.3, 'D+'];
  if (p >= 63) return [1.0, 'D'];
  if (p >= 60) return [0.7, 'D−'];
  return [0, 'F'];
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> المواد ودرجاتها</div>
        <p class="panel-sub">اكتب درجة كل مادة بالنسبة المئوية وعدد ساعاتها المعتمدة.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;font-size:12.5px;color:#9fb4ae;margin-bottom:8px">
          <span>الدرجة ٪</span><span>الساعات</span><span style="width:32px"></span>
        </div>
        <div id="rows" style="display:flex;flex-direction:column;gap:8px"></div>
        <div class="actions">
          <button class="btn btn-ghost btn-sm" id="add">${icon('check', 16)} إضافة مادة</button>
          <button class="btn btn-ghost btn-sm" id="reset">مسح الكل</button>
        </div>
        <div class="out" style="margin-top:16px"></div>
      </section>`));

    const rows = ws.querySelector('#rows');
    const out = ws.querySelector('.out');

    function addRow(grade = '', hours = '3') {
      const row = el(`
        <div class="frow" style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:center">
          <input class="g" type="number" inputmode="decimal" step="any" placeholder="الدرجة ٪" value="${grade}" style="min-width:0">
          <input class="h" type="number" inputmode="decimal" step="any" min="0" placeholder="الساعات" value="${hours}" style="min-width:0">
          <button class="btn-icon danger" type="button" title="حذف المادة" aria-label="حذف المادة">${icon('x', 14)}</button>
        </div>`);
      row.querySelector('.g').addEventListener('input', run);
      row.querySelector('.h').addEventListener('input', run);
      row.querySelector('button').onclick = () => {
        if (rows.children.length === 1) { row.querySelector('.g').value = ''; run(); return; }
        row.remove();
        run();
      };
      rows.appendChild(row);
      return row;
    }

    function run() {
      const list = [...rows.children].map((r) => ({
        g: num(r.querySelector('.g').value),
        h: num(r.querySelector('.h').value),
      })).filter((x) => x.g !== null && x.h !== null && x.h > 0);

      if (!list.length) { out.replaceChildren(); return; }

      let hours = 0, weighted = 0, pts = 0;
      for (const c of list) {
        const p = Math.max(0, Math.min(100, c.g));
        hours += c.h;
        weighted += p * c.h;
        pts += points(p)[0] * c.h;
      }
      const avg = weighted / hours;
      const gpa = pts / hours;
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} معدلك التراكمي</div>
          <div style="display:flex;gap:26px;flex-wrap:wrap">
            <div>
              <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr">${gpa.toFixed(2)}</div>
              <div class="dim" style="font-size:12.5px">من 4.00</div>
            </div>
            <div>
              <div style="font-size:30px;font-weight:700;line-height:1.3;direction:ltr">${avg.toFixed(2)}٪</div>
              <div class="dim" style="font-size:12.5px">المتوسط الموزون</div>
            </div>
          </div>
          <div class="r-stats">
            <span>عدد المواد: <b>${list.length}</b></span>
            <span>مجموع الساعات: <b>${hours.toFixed(2)}</b></span>
            <span>نقاط التقديرات: <b>${pts.toFixed(2)}</b></span>
            <span>تقديرك العام: <b>${points(avg)[1]}</b></span>
          </div>
        </div>`;
    }

    ws.querySelector('#add').onclick = () => { addRow(); run(); };
    ws.querySelector('#reset').onclick = () => {
      rows.replaceChildren();
      addRow();
      out.replaceChildren();
    };

    addRow();
    addRow();
    addRow();
  },
};
