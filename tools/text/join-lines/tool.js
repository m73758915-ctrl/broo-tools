import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'فقرة-مدموجة.txt';




function compute(text, root) {
  const active = root.querySelector('#sep .is-active');
  const sep = active ? active.dataset.v : 'space';
  const joiner = sep === 'none' ? '' : sep === 'comma' ? '، ' : ' ';
  const on = (id) => root.querySelector('#' + id).checked;
  const blocks = on('paras') ? text.split(/\n\s*\n/) : [text];
  const merged = blocks.map((block) => {
    const lines = block.split(/\r\n|\r|\n/).map((l) => l.trim()).filter((l) => l.length);
    let s = '';
    lines.forEach((line, i) => {
      if (i === 0) { s = line; return; }
      if (on('hyphen') && /[-\u2010\u2011]$/.test(s)) s = s.slice(0, -1) + line;
      else s += joiner + line;
    });
    return s;
  }).filter((s) => s.length);
  const out = merged.join('\n\n');
  const linesCount = text.split(/\r\n|\r|\n/).filter((l) => l.trim().length).length;
  return {
    out,
    stats: [
      ['أسطر دُمجت', fmtInt(linesCount)],
      ['فقرات', fmtInt(merged.length)],
      ['الكلمات', fmtInt(out.trim() ? out.trim().split(/\s+/).length : 0)],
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
        <div class="panel-title"><span class="step">١</span> دمج الأسطر في فقرة</div>
        <p class="panel-sub">النص المنسوخ من PDF غالبًا مقطّع إلى أسطر قصيرة. هذه الأداة توصله إلى فقرات طبيعية.</p>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" dir="auto" rows="10" spellcheck="false" placeholder="الصق النص المقطّع إلى أسطر…"></textarea>
          <span class="hint">خيار «حذف الشرطة» يعالج الكلمات الإنجليزية المقطوعة في نهاية السطر مثل inter- national.</span>
        </div>
        <div class="field">
          <label>طريقة الوصل</label>
          <div class="seg" id="sep"><button type="button" data-v="space" class="is-active">بمسافة</button><button type="button" data-v="none">بدون فاصل</button><button type="button" data-v="comma">بفاصلة عربية</button></div>
        </div>
        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="paras" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> الحفاظ على الفقرات (سطر فارغ = فقرة جديدة)</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="hyphen" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> حذف الشرطة في نهاية السطر</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} دمج الأسطر</button>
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
