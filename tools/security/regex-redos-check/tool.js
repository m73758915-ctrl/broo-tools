import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const re = s.trim();
      const flags = [];
      if (/\([^)]*[+*][^)]*\)[+*]/.test(re)) flags.push('مجموعة متكررة تحتوي مكمّمًا (مثل (a+)+) — خطر تعليق مرتفع.');
      if (/\([^)]*\|[^)]*\)[+*]/.test(re)) flags.push('مجموعة بدائل متكررة — قد تنفجر الاحتمالات.');
      if (/(\.\*){2,}/.test(re)) flags.push('تكرار .* أكثر من مرة.');
      if (/\[[^\]]*[^\\]\][+*]\s*[+*]/.test(re)) flags.push('مكمّمان متتاليان على صنف محارف.');
      if (/\{\d{2,},\}/.test(re)) flags.push('حد تكرار مفتوح كبير.');
      if (re.length > 100) flags.push('التعبير طويل جدًا (' + re.length + ' محرفًا) — راجعه.');
      return flags.length ? 'المؤشرات:\n• ' + flags.join('\n• ') : 'ما لقيت أنماط ReDoS معروفة. جرّبه على نص طويل قبل استخدامه في الإنتاج.';
    };
const OUT_NAME = "regex-redos-check-نتيجة.txt";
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
        <div class="panel-title"><span class="step">١</span> التعبير النمطي</div>
        <div class="field">
          <label for="in">التعبير النمطي</label>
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
