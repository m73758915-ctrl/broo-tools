import { el, icon } from '/js/core/ui.js';

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const fmt = (n, d = 0) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');
const utc = (y, m, d) => Date.UTC(y, m, d);
const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

function parseDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
  if (mo < 0 || mo > 11 || d < 1 || d > daysIn(y, mo)) return null;
  return { y, m: mo, d };
}
const label = (t) => `${DAYS[new Date(utc(t.y, t.m, t.d)).getUTCDay()]} ${t.d} ${MONTHS[t.m]} ${t.y}`;

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> التاريخان</div>
        <div class="row-2">
          <div class="field">
            <label for="a">من تاريخ</label>
            <input id="a" type="date">
          </div>
          <div class="field">
            <label for="b">إلى تاريخ</label>
            <input id="b" type="date">
          </div>
        </div>
        <div class="field">
          <label style="display:flex;align-items:center;gap:9px;cursor:pointer">
            <input id="incl" type="checkbox" style="width:auto">
            <span>احسب يوم البداية أيضًا (يجعل الناتج أكبر بيوم)</span>
          </label>
        </div>
        <div class="out"></div>
      </section>`));

    const a = ws.querySelector('#a');
    const b = ws.querySelector('#b');
    const incl = ws.querySelector('#incl');
    const out = ws.querySelector('.out');

    function run() {
      const A = parseDate(a.value);
      const B = parseDate(b.value);
      if (!A || !B) { out.replaceChildren(); return; }

      let x = A, y = B;
      if (utc(B.y, B.m, B.d) < utc(A.y, A.m, A.d)) { x = B; y = A; }
      let total = Math.round((utc(y.y, y.m, y.d) - utc(x.y, x.m, x.d)) / 86400000);
      if (incl.checked) total += 1;

      let years = y.y - x.y;
      let months = y.m - x.m;
      let days = y.d - x.d;
      if (days < 0) {
        months -= 1;
        const pm = y.m === 0 ? 11 : y.m - 1;
        const py = y.m === 0 ? y.y - 1 : y.y;
        days += daysIn(py, pm);
      }
      if (months < 0) { years -= 1; months += 12; }

      const weeks = Math.floor(total / 7);
      const rem = total % 7;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الفرق</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3">
            ${fmt(total)} يوم
          </div>
          <div class="r-stats">
            <span>بالأسابيع: <b>${fmt(weeks)}</b> أسبوعًا${rem ? ` و<b>${fmt(rem)}</b> يوم` : ''}</span>
            <span>بالتفصيل: <b>${fmt(years)}</b> سنة و<b>${fmt(months)}</b> شهر و<b>${fmt(days)}</b> يوم</span>
            <span>بالساعات: <b>${fmt(total * 24)}</b></span>
            <span>من: <b>${label(x)}</b></span>
            <span>إلى: <b>${label(y)}</b></span>
          </div>
        </div>`;
    }

    a.addEventListener('input', run);
    b.addEventListener('input', run);
    incl.addEventListener('change', run);
  },
};
