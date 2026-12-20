import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'نص-محوّل.txt';




function compute(text, root) {
  const active = root.querySelector('#mode .is-active');
  const mode = active ? active.dataset.v : 'upper';
  let out = text;
  if (mode === 'upper') out = text.toUpperCase();
  else if (mode === 'lower') out = text.toLowerCase();
  else if (mode === 'title') out = text.replace(/[\p{L}\p{N}]+/gu, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  else if (mode === 'sentence') out = text.toLowerCase().replace(/(^|[.!?؟…]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  else if (mode === 'toggle') out = Array.from(text).map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join('');
  else {
    const words = text.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    if (mode === 'camel') out = words.map((w, i) => {
      const l = w.toLowerCase();
      return i === 0 ? l : l.charAt(0).toUpperCase() + l.slice(1);
    }).join('');
    else if (mode === 'snake') out = words.map((w) => w.toLowerCase()).join('_');
    else out = words.map((w) => w.toLowerCase()).join('-');
  }
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return {
    out,
    stats: [['الكلمات', fmtInt(words)], ['الأحرف', fmtInt(Array.from(out).length)], ['الحالة', active ? active.textContent : '']],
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
        <div class="panel-title"><span class="step">١</span> تحويل حالة الأحرف</div>
        <p class="panel-sub">اختر الحالة المطلوبة. الحروف العربية لا تتغيّر لأنها لا تملك حالة، ويبقى بقية النص كما هو.</p>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" dir="auto" rows="7" spellcheck="false" placeholder="اكتب النص هنا… مثل: hello world"></textarea>
          <span class="hint">الحالات البرمجية (camelCase وsnake_case وkebab-case) تفصل الكلمات وتزيل الرموز.</span>
        </div>
        <div class="field">
          <label>الحالة</label>
          <div class="seg" id="mode"><button type="button" data-v="upper" class="is-active">كبير</button><button type="button" data-v="lower">صغير</button><button type="button" data-v="title">أول كل كلمة</button><button type="button" data-v="sentence">أول الجملة</button><button type="button" data-v="toggle">عكس الحالة</button><button type="button" data-v="camel">camelCase</button><button type="button" data-v="snake">snake_case</button><button type="button" data-v="kebab">kebab-case</button></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} تحويل</button>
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
