import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const lines = s.split(/\r?\n/).filter((l) => l.trim());
      const first = lines[0] || '';
      const delim = first.includes(';') ? ';' : first.includes('\t') ? '\t' : first.includes('|') ? '|' : ',';
      const target = delim === ';' ? ',' : ';';
      const rows = lines.map((l) => {
        const cells = [];
        let cur = '', q = false;
        for (let i = 0; i < l.length; i++) {
          const c = l[i];
          if (c === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; continue; }
          if (c === delim && !q) { cells.push(cur); cur = ''; continue; }
          cur += c;
        }
        cells.push(cur);
        return cells.map((c) => (c.includes(target) || c.includes('"') ? '"' + c.replace(/"/g, '""') + '"' : c)).join(target);
      });
      return rows.join('\n');
    };
const OUT_NAME = "data.csv";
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
        <div class="panel-title"><span class="step">١</span> نص CSV</div>
        <div class="field">
          <label for="in">نص CSV</label>
          <textarea id="in" rows="9" dir="auto" placeholder="الصق النص هنا…" spellcheck="false"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} بدّل الفاصل</button>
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
          <div class="r-head">${icon('check', 17)} CSV بالفاصل الجديد</div>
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
