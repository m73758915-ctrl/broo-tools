import { el, icon } from '/js/core/ui.js';

const FIELDS = [{"id":"height","label":"الطول","ph":"175","type":"number"},{"id":"neck","label":"محيط الرقبة","ph":"38","type":"number"},{"id":"waist","label":"محيط الخصر","ph":"85","type":"number"},{"id":"hip","label":"محيط الأرداف (للأنثى)","ph":"95","type":"number"},{"id":"sex","label":"الجنس (ذكر/أنثى)","ph":"ذكر","type":"text"}];
const COMPUTE = (v) => {
      const h = req(v.height, 'اكتب الطول.');
      const n = req(v.neck, 'اكتب محيط الرقبة.');
      const w = req(v.waist, 'اكتب محيط الخصر.');
      const male = !/أنثى|انثى|female|f/i.test(String(v.sex || 'ذكر'));
      let bf;
      if (male) {
        need(w > n, 'محيط الخصر لازم يكون أكبر من محيط الرقبة.');
        bf = 495 / (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) - 450;
      } else {
        const hip = req(v.hip, 'للأنثى لازم محيط الأرداف.');
        need(w + hip > n, 'تحقق من القياسات.');
        bf = 495 / (1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.22100 * Math.log10(h)) - 450;
      }
      need(bf > 0 && bf < 70, 'القياسات غير منطقية — تأكد منها.');
      const cat = male
        ? (bf < 6 ? 'دهون أساسية' : bf < 14 ? 'رياضي' : bf < 18 ? 'لياقة' : bf < 25 ? 'مقبول' : 'سمنة')
        : (bf < 14 ? 'دهون أساسية' : bf < 21 ? 'رياضي' : bf < 25 ? 'لياقة' : bf < 32 ? 'مقبول' : 'سمنة');
      return { main: fmt(bf, 1) + '٪', stats: ['التصنيف: <b>' + cat + '</b>', 'الدهون الأساسية للجنس: ' + (male ? '2–5٪' : '10–13٪')] };
    };
const IN_LABEL = "أدخل القياسات بالسنتيمتر";
const BTN = "احسب";
const ICON = "calc";
const NOTES = "تعمل الحسابات داخل متصفحك فقط، ولا تُرسل أي بيانات لأي جهة.";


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
