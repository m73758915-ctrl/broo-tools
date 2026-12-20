import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'قائمة.txt';




function compute(text, root) {
  const segOf = (id) => {
    const a = root.querySelector('#' + id + ' .is-active');
    return a ? a.dataset.v : '';
  };
  const splitMode = segOf('split') || 'lines';
  const fmtMode = segOf('fmt') || 'bullet';
  const dedupe = root.querySelector('#dedupe').checked;
  const parts = splitMode === 'comma' ? text.split(/[,\u060C]/)
    : splitMode === 'semi' ? text.split(/[;\u061B]/)
    : text.split(/\r\n|\r|\n/);
  let items = parts.map((s) => s.replace(/^[\s\-*•]+|[\s]+$/g, '')).filter((s) => s.length);
  if (dedupe) items = Array.from(new Set(items));
  let out;
  if (fmtMode === 'bullet') out = items.map((i) => '- ' + i).join('\n');
  else if (fmtMode === 'num') out = items.map((i, k) => (k + 1) + '. ' + i).join('\n');
  else if (fmtMode === 'ul') out = '<ul>\n' + items.map((i) => '  <li>' + esc(i) + '</li>').join('\n') + '\n</ul>';
  else if (fmtMode === 'ol') out = '<ol>\n' + items.map((i) => '  <li>' + esc(i) + '</li>').join('\n') + '\n</ol>';
  else out = JSON.stringify(items, null, 2);
  return {
    out,
    stats: [['العناصر', fmtInt(items.length)], ['الشكل', fmtMode === 'json' ? 'JSON' : fmtMode === 'ul' ? 'HTML <ul>' : fmtMode === 'ol' ? 'HTML <ol>' : fmtMode === 'num' ? 'مرقّمة' : 'نقطية']],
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
        <div class="panel-title"><span class="step">١</span> تحويل النص إلى قائمة</div>
        <p class="panel-sub">كل سطر (أو كل عنصر بين فواصل) يصبح عنصرًا في القائمة، ويمكنك إخراجه كنص أو HTML أو JSON.</p>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" dir="auto" rows="9" spellcheck="false" placeholder="اكتب العناصر هنا، سطرًا لكل عنصر… أو افصل بينها بفاصلة"></textarea>
          <span class="hint">عند اختيار JSON يكون الناتج مصفوفة نصية جاهزة للاستخدام في الشيفرة.</span>
        </div>
        <div class="field">
          <label>تقسيم العناصر</label>
          <div class="seg" id="split"><button type="button" data-v="lines" class="is-active">كل سطر عنصر</button><button type="button" data-v="comma">فواصل ( , )</button><button type="button" data-v="semi">فاصلة منقوطة ( ؛ )</button></div>
        </div>
        <div class="field">
          <label>شكل الناتج</label>
          <div class="seg" id="fmt"><button type="button" data-v="bullet" class="is-active">نقطية</button><button type="button" data-v="num">مرقّمة</button><button type="button" data-v="ul">HTML <ul></button><button type="button" data-v="ol">HTML <ol></button><button type="button" data-v="json">JSON</button></div>
        </div>
        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="dedupe" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> حذف العناصر المكررة</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} تحويل إلى قائمة</button>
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
