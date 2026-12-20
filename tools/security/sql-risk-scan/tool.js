import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const q = s.replace(/\s+/g, ' ').trim();
      const flags = [];
      if (/\bdrop\s+(table|database)\b/i.test(q)) flags.push('يحتوي DROP — حذف كامل للجدول أو القاعدة.');
      if (/\btruncate\b/i.test(q)) flags.push('يحتوي TRUNCATE — تفريغ كامل.');
      if (/\bdelete\b/i.test(q) && !/\bwhere\b/i.test(q)) flags.push('DELETE بدون WHERE — يحذف كل الصفوف.');
      if (/\bupdate\b/i.test(q) && !/\bwhere\b/i.test(q)) flags.push('UPDATE بدون WHERE — يعدّل كل الصفوف.');
      if (/'[^']*'\s*\+|\+\s*'/i.test(q) || /\$\{/.test(q)) flags.push('يبدو أن قيمًا تُلصق داخل الاستعلام — استخدم معاملات (parameters).');
      if (/\bor\s+1\s*=\s*1\b/i.test(q)) flags.push('نمط حقن معروف: OR 1=1.');
      if (/--\s|\/\*/.test(q)) flags.push('يحتوي تعليقات — قد تُستخدم لإخفاء جزء من الاستعلام.');
      if (/\bunion\b/i.test(q) && /\bselect\b/i.test(q)) flags.push('يحتوي UNION — تحقّق أنه مقصود.');
      if (/\bgrant\b|\brevoke\b/i.test(q)) flags.push('يعدّل الصلاحيات (GRANT/REVOKE).');
      return flags.length ? 'المؤشرات (' + flags.length + '):\n• ' + flags.join('\n• ') : 'ما لقيت أنماطًا خطرة معروفة. هذا فحص سطحي ولا يغني عن مراجعة بشرية.';
    };
const OUT_NAME = "sql-risk-scan-نتيجة.txt";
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
        <div class="panel-title"><span class="step">١</span> استعلام SQL</div>
        <div class="field">
          <label for="in">استعلام SQL</label>
          <textarea id="in" rows="9" dir="auto" placeholder="الصق النص هنا…" spellcheck="false"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('shield', 18)} افحص</button>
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
          <div class="r-head">${icon('check', 17)} النتيجة</div>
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
