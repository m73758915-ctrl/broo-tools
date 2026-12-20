import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'نص-بعد-الاستبدال.txt';


function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}



function compute(text, root) {
  const find = root.querySelector('#find').value;
  const repl = root.querySelector('#repl').value;
  if (!find) return { notice: 'اكتب في حقل «ابحث عن» الكلمة أو العبارة التي تريد استبدالها.' };
  const on = (id) => root.querySelector('#' + id).checked;
  const body = (on('whole') ? '(?<![\\p{L}\\p{N}_])' : '') + escapeRe(find) + (on('whole') ? '(?![\\p{L}\\p{N}_])' : '');
  const flags = 'gu' + (on('ignorecase') ? 'i' : '');
  const re = new RegExp(body, flags);
  let count = 0;
  const out = text.replace(re, (m) => {
    if (on('first') && count >= 1) return m;
    count += 1;
    return repl;
  });
  return {
    out,
    stats: [
      ['عدد الاستبدالات', fmtInt(count)],
      ['الطول قبل', fmtInt(text.length)],
      ['الطول بعد', fmtInt(out.length)],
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
        <div class="panel-title"><span class="step">١</span> بحث واستبدال</div>
        <p class="panel-sub">اكتب ما تبحث عنه وما تريد وضعه مكانه. الرموز الخاصة مثل النقطة تُعامَل كنص عادي.</p>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" dir="auto" rows="9" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
          <span class="hint">عدّاد الاستبدالات يخبرك كم مرة وُجدت العبارة فعليًا.</span>
        </div>
        <div class="field">
          <div class="row-2"><div style="display:flex;flex-direction:column;gap:6px"><span class="hint" style="font-size:12.5px">ابحث عن</span><input type="text" id="find" dir="auto" placeholder="كلمة أو عبارة" value=""></div><div style="display:flex;flex-direction:column;gap:6px"><span class="hint" style="font-size:12.5px">استبدلها بـ</span><input type="text" id="repl" dir="auto" placeholder="اتركه فارغًا للحذف" value=""></div></div>
        </div>
        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="ignorecase" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تجاهل حالة الأحرف</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="whole" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> الكلمة كاملة فقط</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="first" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> استبدال أول ظهور فقط</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} استبدال</button>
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
