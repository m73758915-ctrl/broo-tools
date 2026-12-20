import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const names = {
        0: 'NUL', 9: 'TAB', 10: 'LF', 13: 'CR', 32: 'SPACE', 33: '!', 34: '"', 35: '#', 36: '$', 37: '%',
        38: '&', 39: "'", 40: '(', 41: ')', 42: '*', 43: '+', 44: ',', 45: '-', 46: '.', 47: '/', 58: ':', 59: ';',
        60: '<', 61: '=', 62: '>', 63: '?', 64: '@', 91: '[', 92: '\\', 93: ']', 94: '^', 95: '_', 96: '`',
        123: '{', 124: '|', 125: '}', 126: '~', 127: 'DEL',
      };
      const q = s.trim();
      const rows = [];
      for (let i = 0; i <= 127; i++) {
        const ch = String.fromCharCode(i);
        const printable = i >= 32 && i !== 127;
        const label = names[i] || (printable ? ch : 'تحكّم');
        const line = String(i).padStart(3, ' ') + '  |  ' + (printable ? ch : '·') + '  |  ' + label;
        if (!q || line.includes(q) || String(i) === q) rows.push(line);
      }
      return 'الرمز | المحرف | الوصف\n' + rows.join('\n');
    };
const OUT_NAME = "ascii-table-نتيجة.txt";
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
        <div class="panel-title"><span class="step">١</span> اكتب رمزًا أو حرفًا للتصفية (اختياري)</div>
        <div class="field">
          <label for="in">اكتب رمزًا أو حرفًا للتصفية (اختياري)</label>
          <textarea id="in" rows="9" dir="auto" placeholder="مثال: 65 أو A" spellcheck="false"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} اعرض الجدول</button>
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
          <div class="r-head">${icon('check', 17)} جدول ASCII</div>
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
