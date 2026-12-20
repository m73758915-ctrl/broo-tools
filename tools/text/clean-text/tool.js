import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'نص-منظف.txt';




function compute(text, root) {
  const on = (id) => {
    const n = root.querySelector('#' + id);
    return n ? n.checked : false;
  };
  let out = text;
  let removed = 0;
  const drop = (re) => {
    const before = out.length;
    out = out.replace(re, '');
    removed += before - out.length;
  };

  if (on('invis')) drop(/[\u200B\u200C\u200D\u2060\uFEFF\u00AD]/g);
  if (on('ctrl')) drop(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g);
  if (on('dir')) drop(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g);
  if (on('space')) out = out.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ');
  if (on('quotes')) out = out.replace(/[\u2018\u2019\u201B\u2032]/g, "'").replace(/[\u201C\u201D\u201F\u2033]/g, '"');
  if (on('trim')) out = out.split(/\r\n|\r|\n/).map((l) => l.replace(/^[ \t]+|[ \t]+$/g, '')).join('\n');

  return {
    out,
    stats: [
      ['محارف حُذفت', fmtInt(removed)],
      ['الطول قبل', fmtInt(text.length)],
      ['الطول بعد', fmtInt(out.length)],
      ['الأسطر', fmtInt(out.split(/\r\n|\r|\n/).length)],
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
        <div class="panel-title"><span class="step">١</span> تنظيف النص من التنسيق</div>
        <p class="panel-sub">النص المنسوخ من صفحات الويب أو ملفات PDF يحمل معه محارف لا تُرى تُفسد التنسيق. نظّفه هنا.</p>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" dir="auto" rows="9" spellcheck="false" placeholder="الصق النص الذي تريد تنظيفه…"></textarea>
          <span class="hint">المحارف الخفية (مثل المسافة الصفرية) تسبب مشاكل في البحث والطباعة ولا تظهر على الشاشة.</span>
        </div>
        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="invis" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> حذف المحارف الخفية</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="ctrl" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> حذف محارف التحكم</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="dir" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> حذف علامات الاتجاه</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="space" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> توحيد المسافات الغريبة</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="quotes" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> توحيد علامات الاقتباس</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="trim" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> حذف المسافات الطرفية</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} تنظيف النص</button>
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
