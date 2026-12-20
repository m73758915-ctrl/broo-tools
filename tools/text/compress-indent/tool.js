/* أداة: ضغط المسافات البادئة */
import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const on = (root, id) => {
  const e = root.querySelector('#' + id);
  return !!(e && e.checked);
};
const txt = (root, id) => {
  const e = root.querySelector('#' + id);
  return e ? e.value : '';
};
const segVal = (root, id) => {
  const seg = root.querySelector('#' + id);
  const a = seg ? seg.querySelector('button.is-active') : null;
  if (!a) return '';
  return a.dataset.v || Object.values(a.dataset)[0] || '';
};
const arDigits = (s) => String(s).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
const numVal = (root, id, def, min, max) => {
  const e = root.querySelector('#' + id);
  let v = parseInt(arDigits(e ? e.value : '').replace(/[^0-9-]/g, ''), 10);
  if (!isFinite(v)) v = def;
  if (min != null) v = Math.max(min, v);
  if (max != null) v = Math.min(max, v);
  return v;
};
const EMPTY = 'اكتب أو الصق النص في الحقل أعلاه أولًا لتظهر النتيجة.';
const lineCount = (s) => s.split(/\r\n|\r|\n/).length;
const wordCount = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);

function compute(root) {
  const text = txt(root, 'in');
  if (!text.trim()) return { notice: EMPTY };
  const mode = segVal(root, 'mode') || 'common';
  const width = numVal(root, 'tab', 4, 1, 16);
  const lines = text.split(/\r\n|\r|\n/);
  let outLines;
  let info = '';
  if (mode === 'tabs') {
    outLines = lines.map((l) => l.replace(/\t/g, ' '.repeat(width)));
    info = 'كل Tab ← ' + width + ' مسافات';
  } else if (mode === 'all') {
    outLines = lines.map((l) => l.replace(/^[ \t]+/, ''));
    info = 'حُذفت كل البادئة';
  } else {
    let min = Infinity;
    lines.forEach((l) => {
      if (!l.trim()) return;
      const m = l.match(/^[ \t]*/)[0].length;
      if (m < min) min = m;
    });
    if (!isFinite(min)) min = 0;
    outLines = lines.map((l) => (l.trim() ? l.slice(min) : l));
    info = 'بادئة مشتركة: ' + min + ' محرف';
  }
  const changed = lines.reduce((n, l, i) => (l !== outLines[i] ? n + 1 : n), 0);
  return {
    out: outLines.join('\n'),
    stats: [
      ['أسطر تغيّرت', fmtInt(changed)],
      ['الوضع', info],
      ['الأسطر', fmtInt(lines.length)],
    ],
  };
}


function copyText(value) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(value);
  return Promise.reject(new Error('no-clipboard'));
}

function renderResult(r, host) {
  if (!r) return;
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
        '<button class="btn btn-ghost" id="dl" type="button">' + icon('download', 17) + ' ' + esc(r.fileLabel || 'تنزيل ملف نصي') + '</button>' +
      '</div>' +
    '</div>');
  const body = box.querySelector('.out-body');
  if (r.html) body.innerHTML = r.html;
  if (r.out != null && r.showOut !== false) {
    const ta = el('<textarea readonly dir="auto" rows="9" spellcheck="false"></textarea>');
    ta.value = r.out;
    body.appendChild(ta);
  }
  const copyValue = r.copyText != null ? r.copyText : (r.out || '');
  box.querySelector('#copy').onclick = () => {
    copyText(copyValue)
      .then(() => toast('تم نسخ النتيجة إلى الحافظة.', 'ok'))
      .catch(() => toast('لم يسمح المتصفح بالنسخ — حدّد النص وانسخه يدويًا.', 'err'));
  };
  box.querySelector('#dl').onclick = () => {
    downloadBlob(new Blob([r.out != null ? r.out : copyValue], { type: r.mime || 'text/plain;charset=utf-8' }), r.name || FILE_NAME);
    toast('بدأ تنزيل الملف.', 'ok');
  };
  host.replaceChildren(box);
}

export default {
  mount(root) {
    root.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> ضغط المسافات البادئة</div>
        <p class="panel-sub">مفيد مع الشيفرة المنسوخة من محرّر آخر حيث تبدأ كل الأسطر بمسافات زائدة.</p>
        <div class="field">
          <label>النص</label>
          <textarea id="in" dir="auto" rows="11" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
          <span class="hint">الوضع الأول يزيل المقدار المشترك فقط ويحافظ على التدرّج الداخلي.</span>
        </div>        <div class="field">
          <label></label>
          <div class="seg" id="mode"><button data-v="common" class="is-active" type="button">إزالة البادئة المشتركة</button><button data-v="all" type="button">حذف كل البادئة</button><button data-v="tabs" type="button">Tab ← مسافات</button></div>
        </div>        <div class="field">
          <label>عدد المسافات لكل Tab</label>
          <input type="number" id="tab" dir="auto" placeholder="4" value="4" data-def="4" inputmode="numeric">
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('code', 18)} ضغط البادئة</button>
          <button class="btn btn-ghost" id="clear" type="button">مسح</button>
        </div>
        <div class="out-host"></div>
      </section>
`));
    const host = root.querySelector('.out-host');
    const run = () => {
      let r;
      try {
        r = compute(root);
      } catch (err) {
        host.replaceChildren(el('<div class="error">' + esc(err && err.message ? err.message : 'تعذّر تنفيذ العملية.') + '</div>'));
        return;
      }
      renderResult(r, host);
    };
    let timer = 0;
    const live = () => { clearTimeout(timer); timer = setTimeout(run, 220); };
    const go = root.querySelector('#go');
    if (go) go.onclick = run;
    const clear = root.querySelector('#clear');
    if (clear) clear.onclick = () => {
      root.querySelectorAll('textarea, input').forEach((n) => {
        if (n.type === 'checkbox' || n.type === 'radio') return;
        if (n.tagName === 'TEXTAREA' || n.type === 'text' || n.type === 'number' || n.type === 'search') {
          n.value = n.dataset.def != null ? n.dataset.def : '';
        }
      });
      host.replaceChildren();
      const first = root.querySelector('#in');
      if (first) first.focus();
    };
    root.querySelectorAll('textarea, input[type=text], input[type=number], input[type=search]').forEach((n) => {
      n.addEventListener('input', live);
    });
    root.querySelectorAll('input[type=checkbox], select').forEach((n) => {
      n.addEventListener('change', run);
    });
    root.querySelectorAll('.seg').forEach((seg) => {
      seg.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b || !seg.contains(b)) return;
        seg.querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
        run();
      });
    });
  },
};
