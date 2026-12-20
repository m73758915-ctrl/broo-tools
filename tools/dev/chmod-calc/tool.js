import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const t = String(s).trim();
      const bits = [
        { bit: 4, ch: 'r', name: 'قراءة' },
        { bit: 2, ch: 'w', name: 'كتابة' },
        { bit: 1, ch: 'x', name: 'تنفيذ' },
      ];
      const who = ['المالك', 'المجموعة', 'الآخرون'];
      if (/^[0-7]{3,4}$/.test(t)) {
        const d = t.length === 4 ? t.slice(1) : t;
        const parts = d.split('').map(Number);
        const sym = parts.map((n) => bits.map((b) => (n & b.bit ? b.ch : '-')).join('')).join('');
        const detail = parts.map((n, i) => who[i] + ': ' + (bits.filter((b) => n & b.bit).map((b) => b.name).join(' و ') || 'لا شيء')).join('\n');
        return 'رقمي: ' + t + '\nرمزي: ' + sym + '\n\n' + detail;
      }
      const m = t.match(/^([rwx-]{9})$/);
      if (!m) throw new Error('اكتب 755 أو rwxr-xr-x');
      const g = t.match(/.{3}/g);
      const nums = g.map((tri) => bits.reduce((acc, b) => acc + (tri.includes(b.ch) ? b.bit : 0), 0));
      const detail = nums.map((n, i) => who[i] + ': ' + (bits.filter((b) => n & b.bit).map((b) => b.name).join(' و ') || 'لا شيء')).join('\n');
      return 'رمزي: ' + t + '\nرقمي: ' + nums.join('') + '\n\n' + detail;
    };
const OUT_NAME = "chmod-calc-نتيجة.txt";
const OUT_KIND = "value";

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
        <div class="panel-title"><span class="step">١</span> الصلاحيات</div>
        <div class="field">
          <label for="in">الصلاحيات</label>
          <textarea id="in" rows="9" dir="auto" placeholder="755 أو rwxr-xr-x" spellcheck="false"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('lock', 18)} حوّل</button>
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
