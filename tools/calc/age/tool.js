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

export default {
  mount(ws) {
    const today = new Date();
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> تاريخ الميلاد</div>
        <div class="row-2">
          <div class="field">
            <label for="dob">تاريخ الميلاد</label>
            <input id="dob" type="date">
          </div>
          <div class="field">
            <label for="on">احسب العمر في تاريخ</label>
            <input id="on" type="date">
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-ghost btn-sm" id="now">استخدم تاريخ اليوم</button>
        </div>
        <div class="out"></div>
      </section>`));

    const dob = ws.querySelector('#dob');
    const on = ws.querySelector('#on');
    const out = ws.querySelector('.out');
    const pad = (n) => String(n).padStart(2, '0');
    on.value = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

    ws.querySelector('#now').onclick = () => {
      const t = new Date();
      on.value = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
      run();
    };

    function run() {
      const b = parseDate(dob.value);
      const t = parseDate(on.value) || parseDate(new Date().toISOString().slice(0, 10));
      if (!b) { out.replaceChildren(); return; }

      const from = utc(b.y, b.m, b.d);
      const to = utc(t.y, t.m, t.d);
      if (to < from) {
        out.innerHTML = '<div class="error">تاريخ الحساب قبل تاريخ الميلاد. تأكّد من التواريخ.</div>';
        return;
      }

      let years = t.y - b.y;
      let months = t.m - b.m;
      let days = t.d - b.d;
      if (days < 0) {
        months -= 1;
        const pm = t.m === 0 ? 11 : t.m - 1;
        const py = t.m === 0 ? t.y - 1 : t.y;
        days += daysIn(py, pm);
      }
      if (months < 0) { years -= 1; months += 12; }

      const totalDays = Math.round((to - from) / 86400000);
      const weekday = DAYS[new Date(from).getUTCDay()];

      // عيد الميلاد القادم
      let ny = t.y, nm = b.m, nd = b.d;
      if (nm === 1 && nd === 29 && daysIn(ny, 1) < 29) nd = 28;
      let next = utc(ny, nm, nd);
      if (next < to) {
        ny += 1;
        let d2 = b.d;
        if (b.m === 1 && b.d === 29 && daysIn(ny, 1) < 29) d2 = 28;
        next = utc(ny, b.m, d2);
      }
      const toNext = Math.round((next - to) / 86400000);
      const nextObj = new Date(next);
      const nextLabel = `${DAYS[nextObj.getUTCDay()]} ${nextObj.getUTCDate()} ${MONTHS[nextObj.getUTCMonth()]} ${nextObj.getUTCFullYear()}`;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} عمرك</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.4">
            ${fmt(years)} سنة${months || days ? ' و' + fmt(months) + ' شهر' + (days ? ' و' + fmt(days) + ' يوم' : '') : ''}
          </div>
          <div class="r-stats">
            <span>بالأيام: <b>${fmt(totalDays)}</b> يوم</span>
            <span>بالأسابيع: <b>${fmt(Math.floor(totalDays / 7))}</b> أسبوعًا</span>
            <span>بالساعات: <b>${fmt(totalDays * 24)}</b></span>
            <span>يوم ميلادك: <b>${weekday}</b></span>
            <span>عيد ميلادك القادم: <b>${nextLabel}</b> — بعد <b>${fmt(toNext)}</b> يوم</span>
          </div>
        </div>`;
    }

    dob.addEventListener('input', run);
    on.addEventListener('input', run);
  },
};
