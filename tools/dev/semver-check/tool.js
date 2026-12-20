import { el, icon, toast, downloadBlob } from '/js/core/ui.js';

const FN = (s) => {
      const vs = String(s).trim().split(/[\s,]+/).filter(Boolean);
      if (vs.length < 2) throw new Error('اكتب إصدارين، مثل: 1.4.2 1.5.0');
      const parse = (v) => {
        const m = v.replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
        if (!m) throw new Error('إصدار غير صالح: ' + v + ' — الصيغة الصحيحة 1.2.3');
        return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] || '' };
      };
      const a = parse(vs[0]);
      const b = parse(vs[1]);
      const cmp = (x, y) => (x > y ? 1 : x < y ? -1 : 0);
      let r = cmp(a.major, b.major) || cmp(a.minor, b.minor) || cmp(a.patch, b.patch);
      if (r === 0) {
        if (a.pre && !b.pre) r = -1;
        else if (!a.pre && b.pre) r = 1;
        else if (a.pre && b.pre) r = cmp(a.pre, b.pre);
      }
      const label = r === 0 ? 'متساويان' : (r > 0 ? vs[0] + ' أحدث' : vs[1] + ' أحدث');
      const type = a.major !== b.major ? 'تغيير رئيسي (major)' : a.minor !== b.minor ? 'تغيير فرعي (minor)' : a.patch !== b.patch ? 'إصلاح (patch)' : 'لا فرق في الأرقام';
      return label + '\nنوع الفرق: ' + type +
        '\nالمسافة: ' + Math.abs(a.major - b.major) + ' رئيسي، ' + Math.abs(a.minor - b.minor) + ' فرعي، ' + Math.abs(a.patch - b.patch) + ' إصلاح';
    };
const OUT_NAME = "semver-check-نتيجة.txt";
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
        <div class="panel-title"><span class="step">١</span> الإصداران</div>
        <div class="field">
          <label for="in">الإصداران</label>
          <textarea id="in" rows="9" dir="auto" placeholder="1.4.2" spellcheck="false"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} قارن</button>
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
