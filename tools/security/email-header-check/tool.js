import { el, icon } from '/js/core/ui.js';

const FIELDS = [{"id":"h","label":"ترويسات الرسالة","type":"textarea","wide":true,"ph":"Received: from …\nAuthentication-Results: …\nFrom: …"}];
const COMPUTE = (v) => {
      const h = String(v.h || '');
      need(h.trim(), 'الصق الترويسات.');
      const get = (re) => { const m = h.match(re); return m && m[1] ? m[1].trim() : null; };
      const auth = get(/Authentication-Results:[\s\S]*?(?=\n[A-Za-z-]+:)/i) || get(/Authentication-Results:\s*([^\n]+)/i);
      const spf = (h.match(/spf=(\w+)/i) || [])[1];
      const dkim = (h.match(/dkim=(\w+)/i) || [])[1];
      const dmarc = (h.match(/dmarc=(\w+)/i) || [])[1];
      const from = get(/^From:\s*(.+)$/im);
      const reply = get(/^Reply-To:\s*(.+)$/im);
      const ret = get(/^Return-Path:\s*(.+)$/im);
      const ip = (h.match(/\[(\d{1,3}(?:\.\d{1,3}){3})\]/) || [])[1];
      const flags = [];
      if (spf === 'fail' || spf === 'softfail') flags.push('SPF فاشل — الخادم المرسل غير مصرّح له.');
      if (dkim === 'fail' || dkim === 'none') flags.push('DKIM غير موقّع أو فاشل.');
      if (dmarc === 'fail') flags.push('DMARC فاشل — الرسالة تخالف سياسة النطاق.');
      const dom = (s) => (s && s.match(/@([\w.-]+)/) ? s.match(/@([\w.-]+)/)[1].toLowerCase() : null);
      const fd = dom(from), rd = dom(reply), td = dom(ret);
      if (fd && rd && fd !== rd) flags.push('Reply-To يختلف عن From (' + rd + ' مقابل ' + fd + ') — علامة تصيّد.');
      if (fd && td && fd !== td) flags.push('Return-Path يختلف عن From.');
      const verdict = flags.length >= 2 ? 'رسالة مشبوهة' : flags.length === 1 ? 'تحتاج حذرًا' : 'لا مؤشرات واضحة';
      return {
        main: verdict,
        stats: [
          'SPF: ' + (spf || 'غير مذكور') + ' | DKIM: ' + (dkim || 'غير مذكور') + ' | DMARC: ' + (dmarc || 'غير مذكور'),
          from ? 'المرسل: ' + from : '',
          ip ? 'آخر IP: ' + ip : '',
          flags.length ? flags.map((f) => '• ' + f).join(' ') : 'لم أجد مؤشرات في الترويسات — الحذر يبقى مطلوبًا مع أي طلب مالي أو رابط.',
        ],
      };
    };
const IN_LABEL = "الصق الترويسات";
const BTN = "احسب";
const ICON = "shield";
const NOTES = "الفحص قراءة نصية للترويسات فقط، ولا يتحقق من التوقيعات رقميًا.";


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
