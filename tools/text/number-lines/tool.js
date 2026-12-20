import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'أسطر-مرقّمة.txt';


function toArabicDigits(s) {
  return String(s).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}



function compute(text, root) {
  const active = root.querySelector('#style .is-active');
  const style = active ? active.dataset.v : 'dot';
  const on = (id) => root.querySelector('#' + id).checked;
  const startEl = root.querySelector('#start');
  let start = parseInt(startEl.value, 10);
  if (!Number.isFinite(start) || start < 0) start = 1;
  const lines = text.split(/\r\n|\r|\n/);
  const count = on('skip') ? lines.filter((l) => l.trim().length).length : lines.length;
  const width = String(start + Math.max(0, count - 1)).length;
  let n = start;
  let numbered = 0;
  const out = lines.map((l) => {
    if (on('skip') && !l.trim().length) return l;
    let num = on('pad') ? String(n).padStart(width, '0') : String(n);
    if (on('ar')) num = toArabicDigits(num);
    n += 1;
    numbered += 1;
    if (style === 'paren') return num + ') ' + l;
    if (style === 'dash') return num + ' - ' + l;
    if (style === 'bracket') return '[' + num + '] ' + l;
    if (style === 'plain') return num + ' ' + l;
    return num + '. ' + l;
  });
  return {
    out: out.join('\n'),
    stats: [
      ['أسطر رُقّمت', fmtInt(numbered)],
      ['الرقم الأخير', on('ar') ? toArabicDigits(Math.max(start, n - 1)) : fmtInt(Math.max(start, n - 1))],
      ['الشكل', active ? active.textContent : ''],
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
        <div class="panel-title"><span class="step">١</span> ترقيم الأسطر</div>
        <p class="panel-sub">أضف ترقيمًا متسلسلًا إلى الأسطر — مفيد للقوائم والاقتباسات والمراجع.</p>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" dir="auto" rows="9" spellcheck="false" placeholder="سطر لكل عنصر…"></textarea>
          <span class="hint">يمكنك البدء من أي رقم وتخطّي الأسطر الفارغة.</span>
        </div>
        <div class="field">
          <label>شكل الترقيم</label>
          <div class="seg" id="style"><button type="button" data-v="dot" class="is-active" dir="ltr">1.</button><button type="button" data-v="paren" dir="ltr">1)</button><button type="button" data-v="dash" dir="ltr">1 -</button><button type="button" data-v="bracket" dir="ltr">[1]</button><button type="button" data-v="plain" dir="ltr">1</button></div>
        </div>
        <div class="field">
          <div class="row-2"><div style="display:flex;flex-direction:column;gap:6px"><span class="hint" style="font-size:12.5px">رقم البداية</span><input type="number" id="start" value="1" min="0" step="1"></div><div style="display:flex;flex-direction:column;gap:6px"><span class="hint" style="font-size:12.5px">أصفار بادئة</span><label style="display:flex;align-items:center;gap:8px;height:44px;font-size:13.5px;color:var(--muted)"><input type="checkbox" id="pad" style="width:16px;height:16px;accent-color:#35e6c4"> ترقيم بعرض ثابت</label></div></div>
        </div>
        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="ar" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> أرقام عربية (١ ٢ ٣)</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="skip" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تخطّي الأسطر الفارغة</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} ترقيم الأسطر</button>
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
