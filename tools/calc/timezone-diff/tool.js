import { el, icon } from '/js/core/ui.js';

const ZONES = [
  ['Asia/Hebron', 'فلسطين'], ['Asia/Amman', 'الأردن'], ['Asia/Beirut', 'لبنان'], ['Asia/Damascus', 'سوريا'],
  ['Africa/Cairo', 'مصر'], ['Asia/Riyadh', 'السعودية'], ['Asia/Kuwait', 'الكويت'], ['Asia/Qatar', 'قطر'],
  ['Asia/Dubai', 'الإمارات'], ['Asia/Baghdad', 'العراق'], ['Asia/Muscat', 'عُمان'], ['Asia/Bahrain', 'البحرين'],
  ['Asia/Istanbul', 'تركيا'], ['Asia/Tehran', 'إيران'], ['Asia/Karachi', 'باكستان'], ['Asia/Kolkata', 'الهند'],
  ['Asia/Jakarta', 'إندونيسيا'], ['Asia/Kuala_Lumpur', 'ماليزيا'], ['Asia/Shanghai', 'الصين'], ['Asia/Tokyo', 'اليابان'],
  ['Europe/London', 'لندن'], ['Europe/Paris', 'باريس'], ['Europe/Berlin', 'برلين'], ['Europe/Moscow', 'موسكو'],
  ['Africa/Casablanca', 'المغرب'], ['Africa/Tunis', 'تونس'], ['Africa/Algiers', 'الجزائر'], ['Africa/Khartoum', 'السودان'],
  ['America/New_York', 'نيويورك'], ['America/Chicago', 'شيكاغو'], ['America/Denver', 'دنفر'], ['America/Los_Angeles', 'لوس أنجلوس'],
  ['America/Sao_Paulo', 'ساو باولو'], ['Australia/Sydney', 'سيدني'], ['Pacific/Auckland', 'أوكلاند'], ['UTC', 'توقيت غرينتش'],
];

function offsetMinutes(tz, date) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const p = {};
  for (const part of dtf.formatToParts(date)) if (part.type !== 'literal') p[part.type] = part.value;
  const asUTC = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute), Number(p.second));
  return Math.round((asUTC - date.getTime()) / 60000);
}

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

const hhmm = (tz, date) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
function dayDate(tz, date) {
  const dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  const p = {};
  for (const part of dtf.formatToParts(date)) if (part.type !== 'literal') p[part.type] = part.value;
  const y = Number(p.year), m = Number(p.month), d = Number(p.day);
  return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]} ${y}`;
}

function offsetLabel(mins) {
  const sign = mins < 0 ? '−' : '+';
  const a = Math.abs(mins);
  const h = Math.floor(a / 60);
  const m = a % 60;
  return `غرينتش ${sign} ${h}:${String(m).padStart(2, '0')}`;
}

const pad = (n) => String(n).padStart(2, '0');

export default {
  mount(ws) {
    const opts = ZONES.map(([z, n]) => `<option value="${z}">${n}</option>`).join('');
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> المنطقتان</div>
        <div class="row-2">
          <div class="field"><label for="a">المنطقة الأولى</label><select id="a">${opts}</select></div>
          <div class="field"><label for="b">المنطقة الثانية</label><select id="b">${opts}</select></div>
        </div>
        <div class="out" style="margin-top:18px"></div>
      </section>`));

    ws.appendChild(el(`
      <section class="panel" style="margin-top:16px">
        <div class="panel-title"><span class="step">٢</span> تحويل وقت</div>
        <p class="panel-sub">اكتب الوقت في المنطقة الأولى، واعرف مقابله في الثانية.</p>
        <div class="row-2">
          <div class="field"><label for="d">التاريخ</label><input id="d" type="date"></div>
          <div class="field"><label for="t">الوقت</label><input id="t" type="time" step="60"></div>
        </div>
        <div class="out2"></div>
      </section>`));

    const A = ws.querySelector('#a');
    const B = ws.querySelector('#b');
    const D = ws.querySelector('#d');
    const T = ws.querySelector('#t');
    const out = ws.querySelector('.out');
    const out2 = ws.querySelector('.out2');

    A.value = 'Asia/Hebron';
    B.value = 'UTC';
    const now = new Date();
    D.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    T.value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

    function run() {
      const a = A.value;
      const b = B.value;
      const at = new Date();
      const oa = offsetMinutes(a, at);
      const ob = offsetMinutes(b, at);
      const diff = ob - oa;
      const absDiff = Math.abs(diff);
      const h = Math.floor(absDiff / 60);
      const m = absDiff % 60;
      const diffText = diff === 0 ? 'لا فرق في الوقت' : `${h} ساعة${m ? ` و${m} دقيقة` : ''} ${diff > 0 ? 'متقدّمة' : 'متأخّرة'} المنطقة الثانية عن الأولى`;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الفارق الآن</div>
          <div style="font-size:26px;font-weight:700;color:#a9f4e4;line-height:1.4">${diffText}</div>
          <div class="r-stats">
            <span>الساعة الآن في ${A.options[A.selectedIndex].text}: <b>${hhmm(a, at)}</b> — ${dayDate(a, at)}</span>
            <span>الساعة الآن في ${B.options[B.selectedIndex].text}: <b>${hhmm(b, at)}</b> — ${dayDate(b, at)}</span>
            <span>المنطقة الأولى: <b>${offsetLabel(oa)}</b></span>
            <span>المنطقة الثانية: <b>${offsetLabel(ob)}</b></span>
            <span>${Math.abs(oa - ob) === Math.abs(offsetMinutes(a, new Date(at.getTime() + 180 * 864e5)) - offsetMinutes(b, new Date(at.getTime() + 180 * 864e5))) ? 'الفارق نفسه بعد ستة أشهر' : 'انتبه: الفارق يتغيّر بعد ستة أشهر بسبب التوقيت الصيفي'}</span>
          </div>
        </div>`;
    }

    function convert() {
      if (!D.value || !T.value) { out2.replaceChildren(); return; }
      const [y, mo, d] = D.value.split('-').map(Number);
      const [hh, mm] = T.value.split(':').map(Number);
      const a = A.value;
      const b = B.value;
      // الوقت المحلي في المنطقة الأولى → لحظة مطلقة
      let guess = Date.UTC(y, mo - 1, d, hh, mm) - offsetMinutes(a, new Date(Date.UTC(y, mo - 1, d, hh, mm))) * 60000;
      const oa = offsetMinutes(a, new Date(guess));
      guess = Date.UTC(y, mo - 1, d, hh, mm) - oa * 60000;
      const inst = new Date(guess);
      const srcCheck = hhmm(a, inst);

      out2.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الوقت المقابل</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${hhmm(b, inst)}</div>
          <div class="r-stats">
            <span>في ${B.options[B.selectedIndex].text}: <b>${hhmm(b, inst)}</b> — ${dayDate(b, inst)}</span>
            <span>الوقت الذي أدخلته في ${A.options[A.selectedIndex].text}: <b>${srcCheck}</b> — ${dayDate(a, inst)}</span>
            <span>بتوقيت غرينتش: <b>${hhmm('UTC', inst)}</b></span>
          </div>
        </div>`;
    }

    function all() { run(); convert(); }
    [A, B].forEach((s) => s.addEventListener('change', all));
    [D, T].forEach((s) => s.addEventListener('input', convert));
    all();
  },
};
