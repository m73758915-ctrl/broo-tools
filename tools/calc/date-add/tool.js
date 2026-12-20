import { el, icon, normalizeDigits } from '/js/core/ui.js';

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 0) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');
const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const pad = (n) => String(n).padStart(2, '0');

function parseDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
  if (mo < 0 || mo > 11 || d < 1 || d > daysIn(y, mo)) return null;
  return { y, m: mo, d };
}

export default {
  mount(ws) {
    const t = new Date();
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> التاريخ والمقدار</div>
        <div class="field">
          <label for="d">التاريخ</label>
          <input id="d" type="date" value="${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}">
        </div>
        <div class="row-2">
          <div class="field">
            <label for="n">المقدار</label>
            <input id="n" type="number" inputmode="numeric" step="1" min="0" value="30">
          </div>
          <div class="field">
            <label for="u">الوحدة</label>
            <select id="u">
              <option value="d">أيام</option>
              <option value="w">أسابيع</option>
              <option value="m">أشهر</option>
              <option value="y">سنوات</option>
            </select>
          </div>
        </div>
        <div class="seg" id="dir">
          <button type="button" data-v="1" class="is-active">إضافة إلى التاريخ</button>
          <button type="button" data-v="-1">طرح من التاريخ</button>
        </div>
        <div class="out" style="margin-top:16px"></div>
      </section>`));

    const d = ws.querySelector('#d');
    const n = ws.querySelector('#n');
    const u = ws.querySelector('#u');
    const out = ws.querySelector('.out');
    let dir = 1;

    ws.querySelectorAll('#dir button').forEach((btn) => {
      btn.onclick = () => {
        dir = Number(btn.dataset.v);
        ws.querySelectorAll('#dir button').forEach((x) => x.classList.toggle('is-active', x === btn));
        run();
      };
    });

    function run() {
      const base = parseDate(d.value);
      const amount = num(n.value);
      if (!base || amount === null) { out.replaceChildren(); return; }
      if (amount < 0) { out.innerHTML = '<div class="error">اكتب مقدارًا موجبًا، واستخدم زر الإضافة أو الطرح.</div>'; return; }
      const step = Math.floor(amount) * dir;

      let res;
      if (u.value === 'd' || u.value === 'w') {
        const add = u.value === 'w' ? step * 7 : step;
        const ms = Date.UTC(base.y, base.m, base.d) + add * 86400000;
        const r = new Date(ms);
        res = { y: r.getUTCFullYear(), m: r.getUTCMonth(), d: r.getUTCDate() };
      } else {
        const addM = u.value === 'm' ? step : step * 12;
        const total = base.y * 12 + base.m + addM;
        const y = Math.floor(total / 12);
        const m = ((total % 12) + 12) % 12;
        const dd = Math.min(base.d, daysIn(y, m));
        res = { y, m, d: dd };
      }

      const diffDays = Math.round((Date.UTC(res.y, res.m, res.d) - Date.UTC(base.y, base.m, base.d)) / 86400000);
      const iso = `${res.y}-${pad(res.m + 1)}-${pad(res.d)}`;
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} التاريخ الناتج</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3">${DAYS[new Date(Date.UTC(res.y, res.m, res.d)).getUTCDay()]} ${res.d} ${MONTHS[res.m]} ${res.y}</div>
          <div class="r-stats">
            <span>بالصيغة الرقمية: <b style="direction:ltr;display:inline-block">${iso}</b></span>
            <span>الفرق عن التاريخ الأصلي: <b>${diffDays > 0 ? '+' : ''}${fmt(diffDays)}</b> يوم</span>
            <span>التاريخ الأصلي: <b>${base.d} ${MONTHS[base.m]} ${base.y}</b></span>
          </div>
        </div>`;
    }

    d.addEventListener('input', run);
    n.addEventListener('input', run);
    u.addEventListener('change', run);
    run();
  },
};
