import { el, icon } from '/js/core/ui.js';

const FIELDS = [{"id":"size","label":"المقاس (px)","ph":"240","type":"number"},{"id":"points","label":"عدد النقاط (4-10)","ph":"6","type":"number"},{"id":"seed","label":"بذرة الشكل","ph":"7","type":"number"},{"id":"color","label":"اللون","ph":"#16b697","type":"text"}];
const COMPUTE = (v) => {
      const size = req(v.size), pts = req(v.points), seed = req(v.seed);
      need(pts >= 3 && pts <= 12, 'عدد النقاط بين 3 و12.');
      let s = seed >>> 0;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      const cx = size / 2, cy = size / 2;
      const base = size * 0.32;
      const p = [];
      for (let i = 0; i < pts; i++) {
        const ang = (i / pts) * Math.PI * 2;
        const r = base * (0.78 + rnd() * 0.42);
        p.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
      }
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const start = mid(p[pts - 1], p[0]);
      let d = 'M' + start[0].toFixed(1) + ',' + start[1].toFixed(1);
      for (let i = 0; i < pts; i++) {
        const cur = p[i];
        const nxt = p[(i + 1) % pts];
        const m = mid(cur, nxt);
        d += ' Q' + cur[0].toFixed(1) + ',' + cur[1].toFixed(1) + ' ' + m[0].toFixed(1) + ',' + m[1].toFixed(1);
      }
      d += ' Z';
      const color = String(v.color || '#16b697').trim();
      return {
        main: 'SVG بطول ' + fmt(d.length, 0) + ' حرفًا',
        stats: ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + fmt(size, 0) + ' ' + fmt(size, 0) + '"><path fill="' + color + '" d="' + d + '"/></svg>'],
      };
    };
const IN_LABEL = "اضبط الشكل";
const BTN = "احسب";
const ICON = "palette";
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
