import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const out = [];
      const seen = new Set();
      const push = (y, m, d) => {
        const yy = Number(y) < 100 ? 2000 + Number(y) : Number(y);
        const mm = Number(m), dd = Number(d);
        if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return;
        const iso = String(yy).padStart(4, '0') + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
        if (!seen.has(iso)) { seen.add(iso); out.push(iso); }
      };
      s.replace(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g, (m, a, b, c) => { push(a, b, c); return m; });
      s.replace(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/g, (m, a, b, c) => { push(c, b, a); return m; });
      return out.length ? out.join('\n') : 'ما لقيت تواريخ بصيغة يوم/شهر/سنة أو سنة-شهر-يوم.';
    };
const OUT_NAME = "extract-dates-نتيجة.txt";
const OUT_KIND = "list";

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
        <div class="panel-title"><span class="step">١</span> النص</div>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" rows="9" dir="auto" placeholder="الصق النص هنا…" spellcheck="false"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('text', 18)} استخرج التواريخ</button>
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
          <div class="r-head">${icon('check', 17)} التواريخ</div>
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
