import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const o = JSON.parse(s);
      const isFlat = o && typeof o === 'object' && Object.keys(o).every((k) => /[.[]/.test(k));
      if (isFlat) {
        const out = {};
        Object.keys(o).forEach((k) => {
          const parts = k.replace(/\[(\d+)\]/g, '.$1').split('.').filter((p) => p !== '');
          let cur = out;
          parts.forEach((p, i) => {
            if (i === parts.length - 1) { cur[p] = o[k]; return; }
            if (typeof cur[p] !== 'object' || cur[p] === null) cur[p] = /^\d+$/.test(parts[i + 1]) ? [] : {};
            cur = cur[p];
          });
        });
        return JSON.stringify(out, null, 2);
      }
      const out = {};
      const walk = (v, path) => {
        if (v && typeof v === 'object') {
          const keys = Array.isArray(v) ? v.map((_, i) => String(i)) : Object.keys(v);
          if (!keys.length) { out[path] = Array.isArray(v) ? [] : {}; return; }
          keys.forEach((k) => walk(v[k], path ? path + '.' + k : k));
        } else out[path] = v;
      };
      walk(o, '');
      return JSON.stringify(out, null, 2);
    };
const OUT_NAME = "json-flatten-نتيجة.txt";
const OUT_KIND = "code";

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } finally { ta.remove(); }
  return Promise.resolve();
}

export default {
  mount(ws, ctx) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> JSON متداخل أو مسطّح</div>
        <div class="field">
          <label for="in">JSON متداخل أو مسطّح</label>
          <textarea id="in" rows="9" dir="auto" placeholder="{"user":{"name":"أحمد","tags":["x"]}}" spellcheck="false"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} حوّل</button>
          <button class="btn btn-ghost" id="clr">مسح</button>
        </div>
        <div class="out"></div>
      </section>`));

    const inp = ws.querySelector('#in');
    const out = ws.querySelector('.out');

    function run() {
      const s = inp.value;
      if (!s.trim()) { out.replaceChildren(); return; }
      let r;
      try { r = FN(s); } catch (e) { out.innerHTML = '<div class="error">تعذّرت المعالجة: ' + ((e && e.message) || 'خطأ غير معروف') + '</div>'; return; }
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الناتج</div>
          <textarea id="res" rows="10" dir="auto" readonly spellcheck="false"></textarea>
          <div class="r-stats">${OUT_KIND === 'value' ? '' : OUT_KIND === 'list' ? '<span>عدد النتائج: ' + r.split('\n').filter((l) => l.trim()).length + '</span>' : OUT_KIND === 'code' ? '<span>الأسطر: ' + r.split('\n').length + '</span>' : '<span>الأحرف: ' + r.length + '</span><span>الأسطر: ' + r.split('\n').length + '</span>'}</div>
          <div class="actions" style="margin-top:12px">
            <button class="btn btn-ghost" id="cp">${icon('file', 16)} نسخ</button>
            <button class="btn btn-ghost" id="dl">${icon('download', 16)} تنزيل ملف</button>
          </div>
        </div>`;
      const ta = out.querySelector('#res');
      ta.value = r;
      out.querySelector('#cp').onclick = () => { copyText(r).then(() => toast('تم النسخ')); };
      out.querySelector('#dl').onclick = () => downloadBlob(new Blob([r], { type: 'text/plain;charset=utf-8' }), OUT_NAME);
    }

    inp.addEventListener('input', run);
    ws.querySelector('#go').onclick = run;
    ws.querySelector('#clr').onclick = () => { inp.value = ''; out.replaceChildren(); inp.focus(); };
  },
};
