import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'الجمل.txt';


function splitSentences(text) {
  return (text.match(/[^.!?؟…\n]+[.!?؟…]*/g) || [])
    .map((s) => s.trim())
    .filter((s) => s.length > 1 && /[\p{L}\p{N}]/u.test(s));
}



function compute(text) {
  const sentences = splitSentences(text);
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.length);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lens = sentences.map((s) => (s.trim() ? s.trim().split(/\s+/).length : 0));
  const longest = lens.length ? Math.max(...lens) : 0;
  const shortest = lens.length ? Math.min(...lens) : 0;
  const avg = lens.length ? (lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(1) : '0';
  const out = sentences.map((s, i) => (i + 1) + '. ' + s).join('\n');
  return {
    out,
    stats: [
      ['الجُمل', fmtInt(sentences.length)],
      ['الفقرات', fmtInt(paragraphs.length)],
      ['الكلمات', fmtInt(words)],
      ['متوسط كلمات الجملة', avg],
      ['أطول جملة', fmtInt(longest) + ' كلمة'],
      ['أقصر جملة', fmtInt(shortest) + ' كلمة'],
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
        <div class="panel-title"><span class="step">١</span> عدّ الجُمل والفقرات</div>
        <p class="panel-sub">يعتمد العدّ على علامات نهاية الجملة (نقطة، علامة استفهام، تعجّب، نقاط الحذف) وفصل الفقرات بسطر فارغ.</p>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" dir="auto" rows="10" spellcheck="false" placeholder="الصق فقرة أو مقالًا هنا…"></textarea>
          <span class="hint">النتيجة تعرض الجُمل مرقّمة أيضًا، فتستطيع نسخها كقائمة.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} عدّ الجُمل</button>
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
      n.addEventListener('change', () => { if (false || false || hasInput()) run(); });
    });
    const inEl = root.querySelector('#in');
    if (false && inEl) inEl.addEventListener('input', run);
    if (false) run();
  },
};
