import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const re = s.trim();
      const out = [];
      const names = {
        '\\d': 'رقم (0-9)', '\\D': 'أي شيء غير رقم', '\\w': 'حرف أو رقم أو _', '\\W': 'أي شيء غير حرف/رقم',
        '\\s': 'مسافة أو سطر جديد', '\\S': 'أي شيء غير مسافة', '.': 'أي محرف واحد',
        '^': 'بداية السطر', '$': 'نهاية السطر', '|': 'أو', '*': 'صفر أو أكثر من السابق',
        '+': 'واحد أو أكثر من السابق', '?': 'اختياري (صفر أو واحد)',
      };
      for (let i = 0; i < re.length; i++) {
        const c = re[i];
        let label = null;
        if (c === '\\' && i + 1 < re.length) { label = names[c + re[i + 1]] || 'محرف خاص: ' + re[i + 1]; i++; }
        else if (c === '[') {
          const end = re.indexOf(']', i);
          if (end > i) { label = 'صنف محارف: أي واحد من ' + re.slice(i + 1, end); i = end; }
          else label = 'قوس مربع مفتوح بلا إغلاق';
        } else if (c === '(') label = 'بداية مجموعة';
        else if (c === ')') label = 'نهاية مجموعة';
        else if (c === '{') {
          const end = re.indexOf('}', i);
          if (end > i) { label = 'تكرار ' + re.slice(i + 1, end) + ' مرة'; i = end; }
          else label = 'قوس معقوف مفتوح';
        } else if (names[c]) label = names[c];
        else label = 'المحرف الحرفي «' + c + '»';
        out.push(label);
      }
      return 'عدد الأجزاء: ' + out.length + '\n\n' + out.map((l, i) => (i + 1) + '. ' + l).join('\n');
    };
const OUT_NAME = "regex-explain-نتيجة.txt";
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
        <div class="panel-title"><span class="step">١</span> التعبير النمطي</div>
        <div class="field">
          <label for="in">التعبير النمطي</label>
          <textarea id="in" rows="9" dir="auto" placeholder="^\\d{3}-[A-Z]+$" spellcheck="false"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} اشرح</button>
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
          <div class="r-head">${icon('check', 17)} الشرح</div>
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
