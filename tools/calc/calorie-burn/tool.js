import { el, icon } from '/js/core/ui.js';

const FIELDS = [{"id":"kg","label":"الوزن (كغ)","ph":"70","type":"number"},{"id":"min","label":"المدة (دقيقة)","ph":"45","type":"number"},{"id":"act","label":"النشاط (مشي/جري/سباحة/دراجة/تمارين)","ph":"مشي","type":"text"}];
const COMPUTE = (v) => {
      const kg = req(v.kg, 'اكتب الوزن.');
      const min = req(v.min, 'اكتب المدة.');
      need(kg > 20 && min > 0, 'تحقق من الوزن والمدة.');
      const act = String(v.act || 'مشي').trim();
      const met = /جري|run/i.test(act) ? 9.8 : /سباح|swim/i.test(act) ? 8.3 : /دراج|bike|cycle/i.test(act) ? 7.5 : /تمرين|حديد|gym|weights/i.test(act) ? 6 : /مشي|walk/i.test(act) ? 3.8 : 5;
      const kcal = (met * 3.5 * kg / 200) * min;
      return { main: fmt(kcal, 0) + ' سعرة', stats: ['النشاط: <b>' + act + '</b>', 'شدة النشاط (MET): ' + fmt(met, 1), 'لكل دقيقة: ' + fmt(kcal / min, 1) + ' سعرة'] };
    };
const IN_LABEL = "أدخل وزنك والنشاط";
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
