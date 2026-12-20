import { el, icon } from '/js/core/ui.js';

const FIELDS = [{"id":"p","label":"العبارة","type":"text","wide":true,"ph":"بحر-قمر-مفتاح-91"}];
const COMPUTE = (v) => {
      const p = String(v.p || '');
      need(p.trim(), 'اكتب عبارة.');
      const common = ['password', '123456', '123456789', 'qwerty', '111111', 'iloveyou', 'admin', 'welcome', 'monkey', 'dragon', 'letmein', 'abc123', 'كلمة', 'مرور', 'سري', 'الله', 'محمد', 'احمد', '123'];
      const lower = p.toLowerCase();
      const hits = common.filter((c) => lower.includes(c));
      const words = p.split(/[\s\-_.،,]+/).filter(Boolean);
      const hasLower = /[a-z]/.test(p), hasUpper = /[A-Z]/.test(p), hasDigit = /\d/.test(p), hasSym = /[^\w\s]/.test(p), hasArabic = /[\u0600-\u06FF]/.test(p);
      const classes = [hasLower, hasUpper, hasDigit, hasSym, hasArabic].filter(Boolean).length;
      const alphabet = (hasLower ? 26 : 0) + (hasUpper ? 26 : 0) + (hasDigit ? 10 : 0) + (hasSym ? 33 : 0) + (hasArabic ? 28 : 0) || 26;
      let bits = p.length * Math.log2(alphabet);
      if (words.length >= 3) bits = Math.max(bits, words.length * Math.log2(2000));
      if (hits.length) bits = Math.min(bits, 20);
      const guesses = Math.pow(2, bits);
      const perSec = 1e10;
      const secs = guesses / perSec;
      const human = secs < 60 ? Math.round(secs) + ' ثانية' : secs < 3600 ? Math.round(secs / 60) + ' دقيقة' : secs < 86400 ? Math.round(secs / 3600) + ' ساعة' : secs < 31536000 ? Math.round(secs / 86400) + ' يوم' : Math.round(secs / 31536000).toLocaleString('en-US') + ' سنة';
      const verdict = bits < 40 ? 'ضعيفة' : bits < 60 ? 'متوسطة' : bits < 80 ? 'قوية' : 'قوية جدًا';
      return { main: verdict, stats: ['العشوائية التقديرية: <b>' + fmt(bits, 0) + ' بت</b>', 'زمن التخمين (١٠ مليار/ث): ' + human, hits.length ? 'تحتوي كلمات شائعة: ' + hits.join('، ') : 'لا تحتوي كلمات شائعة من القائمة', 'عدد الكلمات: ' + words.length + ' — الطول: ' + p.length] };
    };
const IN_LABEL = "اكتب العبارة";
const BTN = "احسب";
const ICON = "lock";
const NOTES = "القائمة المحلية صغيرة (الكلمات الشائعة فقط)؛ النتيجة تقديرية وليست فحصًا شاملًا.";


const fmt = (n, d = 2) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');
const num = (v) => {
  const s = String(v ?? '')
    .replace(/[\u0660-\u0669]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x0660 + 48))
    .replace(/[\u06f0-\u06f9]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x06f0 + 48))
    .replace(/[\s,٬]/g, '');
  if (s === '' || !/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const need = (cond, msg) => { if (!cond) throw new Error(msg); };
const req = (v, msg) => { const n = num(v); need(n !== null, msg || 'اكتب رقمًا صحيحًا في كل الحقول المطلوبة.'); return n; };

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> ${IN_LABEL}</div>
        <div class="row-2" id="fields"></div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon(ICON, 18)} ${BTN}</button>
          <button class="btn btn-ghost" id="clr">مسح</button>
        </div>
        <div class="out"></div>
        <div class="notice" style="margin-top:14px">${NOTES}</div>
      </section>`));

    const host = ws.querySelector('#fields');
    const out = ws.querySelector('.out');

    FIELDS.forEach((f) => {
      const wrap = document.createElement('div');
      wrap.className = 'field';
      if (f.wide) wrap.style.gridColumn = '1 / -1';
      const lab = document.createElement('label');
      lab.setAttribute('for', 'f-' + f.id);
      lab.textContent = f.label;
      let inp;
      if (f.type === 'textarea') {
        inp = document.createElement('textarea');
        inp.rows = 7;
        inp.setAttribute('dir', 'auto');
        inp.setAttribute('spellcheck', 'false');
      } else {
        inp = document.createElement('input');
        inp.type = f.type || 'number';
        if (f.type === 'text' || f.type === 'date' || f.type === 'time') inp.setAttribute('inputmode', f.type === 'text' ? 'text' : 'decimal');
        else { inp.step = 'any'; inp.setAttribute('inputmode', 'decimal'); }
      }
      inp.id = 'f-' + f.id;
      if (f.ph) inp.placeholder = f.ph;
      if (f.value) inp.value = f.value;
      wrap.append(lab, inp);
      host.appendChild(wrap);
    });

    const inputs = FIELDS.map((f) => ws.querySelector('#f-' + f.id));

    function run() {
      const v = {};
      FIELDS.forEach((f, i) => { v[f.id] = inputs[i].value; });
      if (FIELDS.every((f) => !String(v[f.id]).trim())) { out.replaceChildren(); return; }
      let r;
      try { r = COMPUTE(v); } catch (e) { out.innerHTML = '<div class="error">' + ((e && e.message) || 'تعذّر الحساب.') + '</div>'; return; }
      const stats = (r.stats || []).filter(Boolean).map((s) => '<span>' + s + '</span>').join('');
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} النتيجة</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${r.main}</div>
          ${stats ? '<div class="r-stats">' + stats + '</div>' : ''}
        </div>`;
    }

    inputs.forEach((i) => i.addEventListener('input', run));
    ws.querySelector('#go').onclick = run;
    ws.querySelector('#clr').onclick = () => { inputs.forEach((i) => { i.value = ''; }); out.replaceChildren(); inputs[0].focus(); };
  },
};
