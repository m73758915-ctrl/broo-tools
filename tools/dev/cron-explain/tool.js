import { el, icon, esc, fmtInt, normalizeDigits } from '/js/core/ui.js';

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTH_NAMES = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
const DOW = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DOW_NAMES = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };

function parseField(spec, min, max, names, label, normalize) {
  const values = new Set();
  let step = null;
  const parts = String(spec).split(',');
  if (!parts.length || parts.some((p) => !p)) throw new Error(`الحقل «${label}» فارغ أو به فاصلة زائدة.`);
  for (const raw of parts) {
    let p = raw.trim().toUpperCase();
    if (!p) throw new Error(`الحقل «${label}» به قيمة فارغة.`);
    let range = p, inc = 1;
    if (p.includes('/')) {
      const [r, s] = p.split('/');
      range = r;
      inc = parseInt(s, 10);
      if (!Number.isFinite(inc) || inc < 1) throw new Error(`خطوة غير صالحة في «${label}»: ${raw}`);
      if (range === '*' && !step) step = inc;
    }
    let from, to;
    if (range === '*') { from = min; to = max; }
    else if (range.includes('-')) {
      const [a1, b1] = range.split('-');
      from = parseValue(a1, names, label);
      to = parseValue(b1, names, label);
    } else {
      from = parseValue(range, names, label);
      to = p.includes('/') ? max : from;
    }
    if (from > to) throw new Error(`النطاق معكوس في «${label}»: ${raw}`);
    if (from < min || to > max) throw new Error(`القيمة خارج النطاق المسموح في «${label}» (${min}–${max}).`);
    for (let v = from; v <= to; v += inc) values.add(v);
  }
  if (normalize) normalize(values);
  return { values, step };
}

function parseValue(v, names, label) {
  const t = String(v).trim().toUpperCase();
  if (names && t in names) return names[t];
  const n = parseInt(normalizeDigits(t), 10);
  if (!Number.isFinite(n)) throw new Error(`قيمة غير مفهومة في «${label}»: ${v}`);
  return n;
}

const list = (set, fmt = (x) => String(x)) => Array.from(set).sort((x, y) => x - y).map(fmt).join('، ');
const isAll = (set, total) => set.size === total;
const pad = (n) => String(n).padStart(2, '0');

function describe(f) {
  const bits = [];
  const time = [];
  if (isAll(f.minutes.values, 60) && isAll(f.hours.values, 24)) time.push('كل دقيقة');
  else if (isAll(f.minutes.values, 60)) time.push(`كل دقيقة خلال الساعات: ${list(f.hours.values, pad)}`);
  else if (f.minutes.step && f.minutes.values.size > 1) time.push(`كل ${f.minutes.step} دقيقة`);
  else if (isAll(f.hours.values, 24)) time.push(`كل ساعة عند الدقيقة ${list(f.minutes.values, pad)}`);
  else if (f.hours.values.size === 1 && f.minutes.values.size === 1) {
    time.push(`عند الساعة ${pad(Array.from(f.hours.values)[0])}:${pad(Array.from(f.minutes.values)[0])}`);
  } else if (f.hours.values.size <= 6 && f.minutes.values.size <= 6) {
    time.push(`عند الأوقات: ${Array.from(f.hours.values).sort((x, y) => x - y).flatMap((h) => Array.from(f.minutes.values).sort((x, y) => x - y).map((m) => `${pad(h)}:${pad(m)}`)).join('، ')}`);
  } else {
    time.push(`عند الساعات ${list(f.hours.values, pad)} والدقائق ${list(f.minutes.values, pad)}`);
  }

  const domAll = isAll(f.dom.values, 31);
  const dowAll = isAll(f.dow.values, 7);
  if (domAll && dowAll) bits.push('كل يوم');
  else if (dowAll) bits.push(`في أيام الشهر: ${list(f.dom.values)}`);
  else if (domAll) bits.push(`في أيام الأسبوع: ${list(f.dow.values, (d) => DOW[d % 7])}`);
  else bits.push(`عندما يوافق يوم الشهر ${list(f.dom.values)} أو يوم الأسبوع ${list(f.dow.values, (d) => DOW[d % 7])} (قاعدة cron: يتحقّق أحد الشرطين)`);

  if (!isAll(f.months.values, 12)) bits.push(`في أشهر: ${list(f.months.values, (m) => MONTHS[m - 1])}`);
  return `${bits.join('، ')} — ${time.join('، ')}`;
}

function nextRuns(f, count = 5) {
  const out = [];
  const start = new Date();
  const hours = Array.from(f.hours.values).sort((a, b) => a - b);
  const mins = Array.from(f.minutes.values).sort((a, b) => a - b);
  const domAll = isAll(f.dom.values, 31);
  const dowAll = isAll(f.dow.values, 7);
  for (let d = 0; d < 800 && out.length < count; d++) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + d);
    if (!f.months.values.has(day.getMonth() + 1)) continue;
    const domOk = f.dom.values.has(day.getDate());
    const dowOk = f.dow.values.has(day.getDay());
    const dayOk = domAll && dowAll ? true : (domAll ? dowOk : (dowAll ? domOk : (domOk || dowOk)));
    if (!dayOk) continue;
    for (const h of hours) {
      for (const m of mins) {
        const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
        if (t.getTime() <= start.getTime()) continue;
        out.push(t);
        if (out.length >= count) return out;
      }
    }
  }
  return out;
}

const FIELDS = [
  ['minutes', 'الدقيقة', 0, 59, null],
  ['hours', 'الساعة', 0, 23, null],
  ['dom', 'يوم الشهر', 1, 31, null],
  ['months', 'الشهر', 1, 12, MONTH_NAMES],
  ['dow', 'يوم الأسبوع', 0, 7, DOW_NAMES],
];

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> تعبير cron</div>
        <div class="field">
          <label for="in">خمسة حقول: الدقيقة، الساعة، يوم الشهر، الشهر، يوم الأسبوع</label>
          <input type="text" id="in" dir="ltr" spellcheck="false" value="0 9 * * 1-5" style="font-family:ui-monospace,monospace;font-size:16px">
          <span class="hint">يدعم * و النطاقات (1-5) والخطوات (*/15) والقوائم (1,15,30) وأسماء مثل MON أو JAN.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('calc', 18)} اشرح</button>
          <button class="btn btn-ghost" data-ex="*/15 * * * *">كل 15 دقيقة</button>
          <button class="btn btn-ghost" data-ex="0 9 * * 1-5">أيام العمل 9 صباحًا</button>
          <button class="btn btn-ghost" data-ex="30 2 1 * *">أول كل شهر</button>
        </div>
        <div class="err-host"></div>
        <div class="out-host" style="margin-top:14px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), errHost = $('.err-host'), outHost = $('.out-host');

    function run() {
      errHost.replaceChildren();
      outHost.replaceChildren();
      const raw = normalizeDigits(input.value).trim().replace(/\s+/g, ' ');
      if (!raw) return;
      const parts = raw.split(' ');
      if (parts.length !== 5) {
        errHost.replaceChildren(el(`<div class="error">التعبير يجب أن يحتوي على خمسة حقول مفصولة بمسافة، وعددها الآن ${fmtInt(parts.length)}. للتعبير ذي الثواني (ستة حقول) استخدم صيغة خمسة حقول هنا.</div>`));
        return;
      }
      let f;
      try {
        f = {};
        FIELDS.forEach(([key, label, min, max, names], i) => {
          const normalize = key === 'dow'
            ? (set) => { if (set.has(7)) { set.delete(7); set.add(0); } }
            : null;
          f[key] = parseField(parts[i], min, max, names, label, normalize);
        });
      } catch (err) {
        errHost.replaceChildren(el(`<div class="error">${esc(err.message)}</div>`));
        return;
      }

      const box = el(`
        <div>
          <div class="notice" style="font-size:14.5px;line-height:1.9"><b>المعنى:</b> ${esc(describe(f))}</div>
          <div class="panel" style="padding:6px 0;margin-top:14px"></div>
        </div>`);
      const table = box.querySelector('.panel');
      FIELDS.forEach(([key, label, min, max, names], i) => {
        const v = f[key].values;
        let text;
        if (key === 'months') text = isAll(v, 12) ? 'كل الشهور' : list(v, (m) => MONTHS[m - 1]);
        else if (key === 'dow') text = isAll(v, 7) ? 'كل الأيام' : list(v, (d) => DOW[d % 7]);
        else text = isAll(v, (max - min + 1)) ? 'كل القيم' : list(v);
        table.appendChild(el(`
          <div class="frow" style="border:0;background:transparent;padding:9px 14px">
            <span class="f-ico">${icon('calc', 15)}</span>
            <div class="f-main">
              <div class="f-meta"><span>${label}</span><span dir="ltr">${esc(parts[i])}</span></div>
              <div class="f-name" style="white-space:normal">${esc(text)}</div>
            </div>
          </div>`));
      });
      outHost.appendChild(box);

      const runs = nextRuns(f, 5);
      const runBox = el(`<div class="field" style="margin-top:16px"><label>التشغيلات القادمة (بتوقيت جهازك)</label><div class="kv" id="runs"></div></div>`);
      const runsEl = runBox.querySelector('#runs');
      if (!runs.length) {
        runsEl.innerHTML = '<span>لا توجد تشغيلات في السنوات القادمة بهذا التعبير.</span>';
      } else {
        runsEl.innerHTML = runs.map((d) => `<span dir="rtl"><b dir="ltr">${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}</b> (${DOW[d.getDay()]})</span>`).join('');
      }
      outHost.appendChild(runBox);
    }

    $('#go').onclick = run;
    input.addEventListener('input', run);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
    ws.querySelectorAll('[data-ex]').forEach((b) => {
      b.onclick = () => { input.value = b.dataset.ex; run(); };
    });
    run();
  },
};
