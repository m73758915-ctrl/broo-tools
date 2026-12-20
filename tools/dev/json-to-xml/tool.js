import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const o = JSON.parse(s);
      const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const node = (k, v, ind) => {
        const pad = '  '.repeat(ind);
        if (v === null || v === undefined) return pad + '<' + k + '/>';
        if (Array.isArray(v)) return v.map((x) => node(k, x, ind)).join('\n');
        if (typeof v === 'object') {
          return pad + '<' + k + '>\n' + Object.keys(v).map((kk) => node(kk, v[kk], ind + 1)).join('\n') + '\n' + pad + '</' + k + '>';
        }
        return pad + '<' + k + '>' + esc(v) + '</' + k + '>';
      };
      if (o && typeof o === 'object' && !Array.isArray(o)) {
        return '<root>\n' + Object.keys(o).map((k) => node(k, o[k], 1)).join('\n') + '\n</root>';
      }
      return '<root>' + esc(o) + '</root>';
    };
const OUT_NAME = "data.xml";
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
        <div class="panel-title"><span class="step">١</span> JSON</div>
        <div class="field">
          <label for="in">JSON</label>
          <textarea id="in" rows="9" dir="auto" placeholder="{"name":"أحمد","age":30}" spellcheck="false"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} حوّل إلى XML</button>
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
          <div class="r-head">${icon('check', 17)} XML</div>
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
