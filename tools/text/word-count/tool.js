import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'عدّاد-النص.txt';


function countWords(t) {
  const s = t.trim();
  return s ? s.split(/\s+/).filter(Boolean).length : 0;
}
function arDigits(n) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}



function compute(text) {
  const words = countWords(text);
  const chars = Array.from(text).length;
  const charsNoSpace = Array.from(text.replace(/\s/gu, '')).length;
  const lines = text.length ? text.split(/\r\n|\r|\n/).length : 0;
  const filled = text.split(/\r\n|\r|\n/).filter((l) => l.trim().length).length;
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length).length;
  const sentences = text.split(/[.!?؟…]+/).map((s) => s.trim()).filter((s) => s.length > 1 && /[\p{L}\p{N}]/u.test(s)).length;
  const tokens = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const unique = new Set(tokens).size;
  const longest = tokens.reduce((m, w) => Math.max(m, w.length), 0);
  const avgWord = words ? (charsNoSpace / words).toFixed(1) : '0';
  const secs = Math.round((words / 180) * 60);
  const reading = secs < 60 ? arDigits(secs) + ' ثانية' : arDigits(Math.round(secs / 60)) + ' دقيقة';

  const out = [
    'عدد الكلمات: ' + arDigits(words),
    'عدد الأحرف: ' + arDigits(chars),
    'الأحرف بدون مسافات: ' + arDigits(charsNoSpace),
    'الأسطر: ' + arDigits(lines) + ' (غير الفارغة: ' + arDigits(filled) + ')',
    'الجُمل: ' + arDigits(sentences),
    'الفقرات: ' + arDigits(paragraphs),
    'كلمات مختلفة: ' + arDigits(unique),
    'متوسط طول الكلمة: ' + arDigits(avgWord) + ' حرف',
    'أطول كلمة: ' + arDigits(longest) + ' حرف',
    'وقت القراءة: ' + reading,
  ].join('\n');

  return {
    out,
    stats: [
      ['الكلمات', arDigits(words)],
      ['الأحرف', arDigits(chars)],
      ['الأسطر', arDigits(lines)],
      ['الجُمل', arDigits(sentences)],
      ['الفقرات', arDigits(paragraphs)],
      ['وقت القراءة', reading],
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
        <div class="panel-title"><span class="step">١</span> عدّاد الكلمات والأحرف</div>
        <p class="panel-sub">الأرقام تتحدّث وحدها أثناء الكتابة. الصق نصك وستجد كل الإحصاءات في الأسفل.</p>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" dir="auto" rows="10" spellcheck="false" placeholder="اكتب هنا أو الصق أي نص…"></textarea>
          <span class="hint">يشمل العدّ الكلمات العربية والإنجليزية، ويحسب وقت القراءة بسرعة ١٨٠ كلمة في الدقيقة.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} إعادة العدّ</button>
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
      if (!false && !text.length) {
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
        if (hasInput() || false) run();
      });
    });
    root.querySelectorAll('input[type=checkbox], select, input[type=number], input[type=text], input[type=search]').forEach((n) => {
      n.addEventListener('change', () => { if (false || true || hasInput()) run(); });
    });
    const inEl = root.querySelector('#in');
    if (true && inEl) inEl.addEventListener('input', run);
    if (false) run();
  },
};
