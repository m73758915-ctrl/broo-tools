import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'نص-عربي-تجريبي.txt';


const POOL = ['العلم', 'المعرفة', 'الطالب', 'الكتاب', 'الصفحة', 'المدينة', 'الشمس', 'المساء', 'الفكرة', 'الطريق',
  'الصوت', 'اللون', 'الباب', 'الشجرة', 'الماء', 'الهواء', 'الوقت', 'العمل', 'الجهد', 'النتيجة', 'البداية', 'النهاية',
  'الحكاية', 'الكلمة', 'الجملة', 'المعنى', 'السؤال', 'الجواب', 'الحقيقة', 'الخيال', 'الضوء', 'الظل', 'الصحراء',
  'النجوم', 'السماء', 'الليل', 'الصباح', 'الرحلة', 'الخريطة', 'البيت', 'النافذة', 'الحديقة', 'المطر', 'النسيم',
  'الورقة', 'القلم', 'الرسم', 'اللحن', 'الذكرى', 'الأمل', 'الصبر', 'الفرح', 'الهدوء', 'النظام', 'الخطوة', 'المسافة',
  'الجهة', 'الطريقة', 'التجربة', 'الفصل', 'القصة', 'الوعد', 'الحديث', 'الصمت', 'المشهد', 'اللوحة', 'السطر'];
const CONNECT = ['في', 'من', 'على', 'مع', 'بين', 'حول', 'خلال', 'بعد', 'قبل', 'داخل', 'عند', 'إلى'];

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function makeSentence(min, max) {
  const n = min + Math.floor(Math.random() * (max - min + 1));
  const words = [];
  for (let i = 0; i < n; i++) {
    if (i > 0 && Math.random() < 0.28) words.push(pick(CONNECT));
    else words.push(pick(POOL));
  }
  let s = words.join(' ');
  if (n > 7 && Math.random() < 0.45) {
    const cut = Math.floor(n / 2);
    s = words.slice(0, cut).join(' ') + '، ' + words.slice(cut).join(' ');
  }
  const r = Math.random();
  return s + (r < 0.12 ? '؟' : r < 0.18 ? '!' : '.');
}

function makeParagraph(count) {
  const sentences = [];
  for (let i = 0; i < count; i++) sentences.push(makeSentence(5, 13));
  return sentences.join(' ');
}



function compute(text, root) {
  const pEl = root.querySelector('#paras');
  const sEl = root.querySelector('#sents');
  const paras = Math.max(1, Math.min(20, parseInt(pEl.value, 10) || 3));
  const sents = Math.max(1, Math.min(20, parseInt(sEl.value, 10) || 4));
  const blocks = [];
  for (let i = 0; i < paras; i++) blocks.push(makeParagraph(sents));
  const out = blocks.join('\n\n');
  const words = out.trim() ? out.trim().split(/\s+/).length : 0;
  return {
    out,
    stats: [
      ['الفقرات', fmtInt(paras)],
      ['الكلمات', fmtInt(words)],
      ['الأحرف', fmtInt(Array.from(out).length)],
    ],
  };
}


function copyText(value) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(value);
  return Promise.reject(new Error('no-clipboard'));
}

function renderResult(r, host) {
  if (r.notice) {
    host.replaceChildren(el('<div class="notice">' + esc(r.notice) + '</div>'));
    return;
  }
  const stats = (r.stats || [])
    .map((s) => '<span>' + esc(s[0]) + ': <b>' + esc(String(s[1])) + '</b></span>')
    .join('');
  const box = el(
    '<div class="result">' +
      '<div class="r-head">' + icon('check', 17) + ' ' + esc(r.head || 'النتيجة جاهزة') + '</div>' +
      (stats ? '<div class="r-stats">' + stats + '</div>' : '') +
      '<div class="out-body"></div>' +
      '<div class="r-actions">' +
        '<button class="btn btn-primary" id="copy" type="button">' + icon('file', 17) + ' نسخ النتيجة</button>' +
        '<button class="btn btn-ghost" id="dl" type="button">' + icon('download', 17) + ' تنزيل ملف نصي</button>' +
      '</div>' +
    '</div>');
  const body = box.querySelector('.out-body');
  if (r.html) {
    body.innerHTML = r.html;
  } else {
    const ta = el('<textarea readonly dir="auto" rows="9" spellcheck="false"></textarea>');
    ta.value = r.out || '';
    body.appendChild(ta);
  }
  const copyValue = r.copyText != null ? r.copyText : (r.out || '');
  box.querySelector('#copy').onclick = () => {
    copyText(copyValue)
      .then(() => toast('تم نسخ النتيجة إلى الحافظة.', 'ok'))
      .catch(() => toast('لم يسمح المتصفح بالنسخ — حدّد النص وانسخه يدويًا.', 'err'));
  };
  box.querySelector('#dl').onclick = () => {
    downloadBlob(new Blob([r.out || copyValue || ''], { type: 'text/plain;charset=utf-8' }), r.name || FILE_NAME);
    toast('بدأ تنزيل الملف النصي.', 'ok');
  };
  host.replaceChildren(box);
}

export default {
  mount(root) {
    root.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> نص عربي تجريبي</div>
        <p class="panel-sub">اختر عدد الفقرات وعدد الجُمل في كل فقرة، ثم اضغط الزر لتوليد نص عربي مترابط الشكل.</p>
        <div class="field">
          <div class="row-2"><div style="display:flex;flex-direction:column;gap:6px"><span class="hint" style="font-size:12.5px">عدد الفقرات</span><input type="number" id="paras" value="3" min="1" max="20" step="1"></div><div style="display:flex;flex-direction:column;gap:6px"><span class="hint" style="font-size:12.5px">جُمل في كل فقرة</span><input type="number" id="sents" value="4" min="1" max="20" step="1"></div></div>
        </div>
        <div class="notice">هذا نص تجريبي للتصاميم فقط: كلمات عربية مترابطة بلا معنى مقصود، ولا يحتاج اتصالًا بالشبكة.</div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('sparkle', 18)} توليد نص جديد</button>
          <button class="btn btn-ghost" id="clear" type="button">مسح</button>
        </div>
        <div class="out-host"></div>
      </section>`));
    const host = root.querySelector('.out-host');
    const go = root.querySelector('#go');
    const clear = root.querySelector('#clear');
    const inputs = () => Array.from(root.querySelectorAll('textarea:not([readonly]), input[type=text], input[type=search]'));
    const hasInput = () => {
      const e = root.querySelector('#in');
      return !!(e && e.value.length);
    };

    const run = () => {
      const text = (root.querySelector('#in') ? root.querySelector('#in').value : '');
      if (!true && !text.length) {
        host.replaceChildren(el('<div class="notice">اكتب أو الصق النص في الحقل أعلاه أولًا لتظهر النتيجة.</div>'));
        return;
      }
      let r;
      try {
        r = compute(text, root);
      } catch (err) {
        host.replaceChildren(el('<div class="error">' + esc(err && err.message ? err.message : 'تعذّر تنفيذ العملية.') + '</div>'));
        return;
      }
      renderResult(r, host);
    };

    if (go) go.onclick = run;
    if (clear) clear.onclick = () => {
      inputs().forEach((n) => { n.value = ''; });
      host.replaceChildren();
      const first = root.querySelector('#in');
      if (first) first.focus();
    };
    root.querySelectorAll('.seg').forEach((seg) => {
      seg.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b || !seg.contains(b)) return;
        seg.querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
        if (hasInput() || true) run();
      });
    });
    root.querySelectorAll('input[type=checkbox], select, input[type=number], input[type=text], input[type=search]').forEach((n) => {
      n.addEventListener('change', () => { if (true || false || hasInput()) run(); });
    });
    const inEl = root.querySelector('#in');
    if (false && inEl) inEl.addEventListener('input', run);
    if (true) run();
  },
};
