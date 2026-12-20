import { el, icon, normalizeDigits, toast, esc } from '/js/core/ui.js';

const UNITS = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const TENS = ['', 'عشرة', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUND = ['', 'مئة', 'مئتان', 'ثلاثمئة', 'أربعمئة', 'خمسمئة', 'ستمئة', 'سبعمئة', 'ثمانمئة', 'تسعمئة'];
const SCALE = [
  { one: '', two: '', few: '', many: '' },
  { one: 'ألف', two: 'ألفان', few: 'آلاف', many: 'ألفًا' },
  { one: 'مليون', two: 'مليونان', few: 'ملايين', many: 'مليونًا' },
  { one: 'مليار', two: 'ملياران', few: 'مليارات', many: 'مليارًا' },
  { one: 'تريليون', two: 'تريليونان', few: 'تريليونات', many: 'تريليونًا' },
];

function under1000(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts = [];
  if (h) parts.push(HUND[h]);
  if (r) {
    if (r <= 10) parts.push(UNITS[r]);
    else if (r === 11) parts.push('أحد عشر');
    else if (r === 12) parts.push('اثنا عشر');
    else if (r < 20) parts.push(UNITS[r - 10] + ' عشر');
    else {
      const t = Math.floor(r / 10);
      const u = r % 10;
      parts.push(u ? UNITS[u] + ' و' + TENS[t] : TENS[t]);
    }
  }
  return parts.join(' و');
}

function groupWords(v, idx) {
  const s = SCALE[idx];
  if (v === 0) return '';
  if (idx === 0) return under1000(v);
  if (v === 1) return s.one;
  if (v === 2) return s.two;
  if (v <= 10) return under1000(v) + ' ' + s.few;
  return under1000(v) + ' ' + s.many;
}

function toWords(intStr) {
  const digits = intStr.replace(/^0+/, '') || '0';
  if (digits === '0') return 'صفر';
  const groups = [];
  for (let i = digits.length; i > 0; i -= 3) groups.push(digits.slice(Math.max(0, i - 3), i));
  const out = [];
  for (let g = groups.length - 1; g >= 0; g--) {
    const v = Number(groups[g]);
    const w = groupWords(v, g);
    if (w) out.push(w);
  }
  return out.join(' و');
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اكتب الرقم</div>
        <div class="field">
          <label for="n">الرقم (بأرقام عربية أو إنجليزية)</label>
          <input id="n" type="text" inputmode="decimal" placeholder="مثال: 1254300">
        </div>
        <div class="actions">
          <button class="btn btn-ghost btn-sm" id="copy">${icon('text', 16)} نسخ الكلمات</button>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">يعمل حتى التريليونات. الكسر يُقرأ رقمًا رقمًا بعد كلمة «فاصلة».</p>
      </section>`));

    const input = ws.querySelector('#n');
    const out = ws.querySelector('.out');
    let last = '';

    function run() {
      const raw = normalizeDigits(input.value).replace(/[\s,٬]/g, '');
      if (!raw) { out.replaceChildren(); last = ''; return; }
      if (!/^-?\d*(\.\d*)?$/.test(raw) || raw === '-' || raw === '.' || raw === '-.') {
        out.innerHTML = '<div class="error">اكتب رقمًا صحيحًا، بدون حروف أو رموز.</div>';
        last = '';
        return;
      }
      const neg = raw.startsWith('-');
      const body = raw.replace(/^-/, '');
      const [intPart, fracPart] = body.split('.');
      if (intPart.length > 16) { out.innerHTML = '<div class="error">الرقم أكبر من أن يُكتب بالكلمات هنا.</div>'; return; }

      let words = toWords(intPart || '0');
      if (fracPart) {
        const fw = fracPart.split('').map((d) => UNITS[Number(d)] || 'صفر').join(' و');
        words += ' فاصلة ' + fw;
      }
      if (neg) words = 'سالب ' + words;
      last = words;

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} بالكلمات</div>
          <div style="font-size:19px;font-weight:600;line-height:1.9;color:#d8eee7">${esc(words)}</div>
          <div class="r-stats"><span>الرقم: <b style="direction:ltr;display:inline-block">${esc(body || '0')}</b>${neg ? ' (سالب)' : ''}</span></div>
        </div>`;
    }

    input.addEventListener('input', run);
    ws.querySelector('#copy').onclick = async () => {
      if (!last) { toast('اكتب رقمًا أولًا.', 'err'); return; }
      try {
        await navigator.clipboard.writeText(last);
        toast('تم نسخ الكلمات.', 'ok');
      } catch (_) {
        toast('لم يتمكن المتصفح من النسخ. حدّد النص وانسخه يدويًا.', 'err');
      }
    };
  },
};
