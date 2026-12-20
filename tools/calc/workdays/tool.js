import { el, icon } from '/js/core/ui.js';

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtDate = (d) => `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الفترة</div>
        <div class="row-2">
          <div class="field"><label for="from">من تاريخ</label><input id="from" type="date"></div>
          <div class="field"><label for="to">إلى تاريخ</label><input id="to" type="date"></div>
        </div>
        <div class="panel-title" style="margin-top:18px"><span class="step">٢</span> أيام العمل عندك</div>
        <div class="seg" id="days" style="flex-wrap:wrap">
          ${DAYS.map((n, i) => `<button type="button" data-d="${i}" class="${i >= 1 && i <= 5 ? 'is-active' : ''}">${n}</button>`).join('')}
        </div>
        <div class="row-2" style="margin-top:14px">
          <div class="field">
            <label for="hol">عدد أيام العطل الرسمية داخل الفترة</label>
            <input id="hol" type="number" inputmode="numeric" step="1" min="0" placeholder="0">
          </div>
          <div class="field">
            <label for="inc">احتساب يوم البداية</label>
            <select id="inc">
              <option value="yes">نعم، احسبه</option>
              <option value="no">لا، ابدأ من اليوم التالي</option>
            </select>
          </div>
        </div>
        <div class="out"></div>
      </section>`));

    const from = ws.querySelector('#from');
    const to = ws.querySelector('#to');
    const hol = ws.querySelector('#hol');
    const inc = ws.querySelector('#inc');
    const daysBar = ws.querySelector('#days');
    const out = ws.querySelector('.out');

    const now = new Date();
    from.value = iso(now);
    const later = new Date(now.getTime() + 30 * 864e5);
    to.value = iso(later);

    daysBar.querySelectorAll('button').forEach((b) => {
      b.onclick = () => { b.classList.toggle('is-active'); run(); };
    });

    function workSet() {
      const s = new Set();
      daysBar.querySelectorAll('button').forEach((b) => { if (b.classList.contains('is-active')) s.add(Number(b.dataset.d)); });
      return s;
    }

    function run() {
      const ws_ = workSet();
      if (!ws_.size) { out.innerHTML = '<div class="error">اختر يوم عمل واحدًا على الأقل.</div>'; return; }
      if (!from.value || !to.value) { out.replaceChildren(); return; }

      const [fy, fm, fd] = from.value.split('-').map(Number);
      const [ty, tm, td] = to.value.split('-').map(Number);
      let a = new Date(Date.UTC(fy, fm - 1, fd));
      const b = new Date(Date.UTC(ty, tm - 1, td));
      if (b < a) { out.innerHTML = '<div class="error">تاريخ النهاية قبل تاريخ البداية.</div>'; return; }
      if (inc.value === 'no') a = new Date(a.getTime() + 864e5);
      if (a > b) { out.innerHTML = '<div class="error">لا توجد أيام في هذه الفترة.</div>'; return; }

      const span = Math.round((b - a) / 864e5) + 1;
      if (span > 40000) { out.innerHTML = '<div class="error">الفترة طويلة جدًا، اختر أقل من ١٠٠ سنة.</div>'; return; }

      let work = 0;
      const cursor = new Date(a);
      for (let i = 0; i < span; i++) {
        if (ws_.has(cursor.getUTCDay())) work++;
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }

      const H = Math.max(0, Math.round(Number(hol.value) || 0));
      const net = Math.max(0, work - H);
      const names = [...ws_].sort((x, y) => x - y).map((d) => DAYS[d]).join('، ');

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} أيام العمل</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.3">${net} يومًا</div>
          <div class="r-stats">
            <span>من <b>${fmtDate(a)}</b> إلى <b>${fmtDate(b)}</b></span>
            <span>إجمالي الأيام في الفترة: <b>${span}</b></span>
            <span>أيام العمل قبل خصم العطل: <b>${work}</b></span>
            <span>أيام العطل المخصومة: <b>${H}</b></span>
            <span>أيام العمل في الأسبوع عندك: <b>${names}</b> (${ws_.size} أيام)</span>
            <span>عدد أسابيع العمل الكاملة: <b>${Math.floor(net / ws_.size)}</b></span>
          </div>
        </div>`;
    }

    [from, to, hol, inc].forEach((x) => x.addEventListener('input', run));
    inc.addEventListener('change', run);
    run();
  },
};
