import { el, icon } from '/js/core/ui.js';

const FIELDS = [{"id":"g","label":"التاريخ الميلادي","ph":"2026-12-21","type":"date"},{"id":"hy","label":"أو سنة هجرية (للتحويل للعكسي)","ph":"1448","type":"number"},{"id":"hm","label":"الشهر الهجري","ph":"6","type":"number"},{"id":"hd","label":"اليوم الهجري","ph":"11","type":"number"}];
const COMPUTE = (v) => {
      const fmtH = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
      const fmtG = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
      if (v.g) {
        const d = new Date(v.g + 'T12:00:00');
        need(!isNaN(d), 'التاريخ غير صالح.');
        const hij = fmtH.format(d);
        return { main: hij, stats: ['الميلادي: ' + fmtG.format(d), 'اليوم: ' + new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(d)] };
      }
      const y = req(v.hy, 'اكتب التاريخ الميلادي أو السنة الهجرية.');
      const m = req(v.hm, 'اكتب الشهر الهجري.');
      const day = req(v.hd, 'اكتب اليوم الهجري.');
      need(m >= 1 && m <= 12, 'الشهر الهجري بين 1 و12.');
      need(day >= 1 && day <= 30, 'اليوم الهجري بين 1 و30.');
      const target = y + '/' + m + '/' + day;
      let start = new Date(Date.UTC(622, 6, 19));
      start = new Date(Date.UTC(622 + Math.round((y - 1) * 0.970224), 0, 1));
      let found = null;
      for (let i = 0; i < 800; i++) {
        const d = new Date(start.getTime() + i * 86400000);
        const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
        const get = (t) => Number((parts.find((p) => p.type === t) || {}).value);
        if (get('year') === y && get('month') === m && get('day') === day) { found = d; break; }
      }
      need(found, 'ما قدرت ألاقي التاريخ الهجري — تأكد من اليوم والشهر.');
      return { main: fmtG.format(found), stats: ['الهجري: ' + target, 'اليوم: ' + new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(found)] };
    };
const IN_LABEL = "أدخل تاريخًا ميلاديًا (سنة-شهر-يوم)";
const BTN = "احسب";
const ICON = "calc";
const NOTES = "التحويل يعتمد تقويم أم القرى عبر دعم المتصفح، وقد يفرق يومًا في بعض الأشهر.";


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
