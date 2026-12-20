import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const voidTags = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;
      const tokens = s.replace(/>\s+</g, '><').replace(/</g, '\n<').split('\n').filter((t) => t.trim());
      let depth = 0;
      const out = [];
      tokens.forEach((t) => {
        const isClose = /^<\//.test(t);
        const name = (t.match(/^<\/?([a-zA-Z0-9-]+)/) || [])[1] || '';
        const selfClose = /\/>$/.test(t) || voidTags.test(name) || /^<!/.test(t);
        if (isClose) depth = Math.max(0, depth - 1);
        out.push('  '.repeat(depth) + t.trim());
        if (!isClose && !selfClose && /^</.test(t)) depth++;
      });
      return out.join('\n');
    };
const OUT_NAME = "page.html";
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
        <div class="panel-title"><span class="step">١</span> كود HTML</div>
        <div class="field">
          <label for="in">كود HTML</label>
          <textarea id="in" rows="9" dir="auto" placeholder="<div><p>نص</p></div>" spellcheck="false"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} نسّق</button>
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
          <div class="r-head">${icon('check', 17)} HTML منسّق</div>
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
