import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'تكرار-الكلمات.txt';


const STOP_WORDS = new Set(['في', 'من', 'على', 'إلى', 'عن', 'أن', 'إن', 'لا', 'ما', 'هو', 'هي', 'ثم', 'قد', 'كل',
  'هذا', 'هذه', 'ذلك', 'التي', 'الذي', 'مع', 'أو', 'و', 'ب', 'ل', 'كان', 'كانت', 'بعد', 'قبل', 'بين', 'حتى', 'إذا',
  'كما', 'لكن', 'هناك', 'هنا', 'نحن', 'أنت', 'أنا', 'هم', 'لم', 'لن', 'إنه', 'علي', 'إلي', 'له', 'لها', 'به', 'بها',
  'منه', 'منها', 'عنه', 'عنها', 'أنه', 'أنها', 'الذين', 'اللذين', 'عند', 'لدى', 'سوف', 'ليس', 'ليست', 'ولا', 'وما']);



function compute(text, root) {
  const on = (id) => root.querySelector('#' + id).checked;
  const minEl = root.querySelector('#min');
  const topEl = root.querySelector('#top');
  const min = Math.max(1, Math.min(100, parseInt(minEl.value, 10) || 1));
  const top = Math.max(5, Math.min(300, parseInt(topEl.value, 10) || 50));
  let src = text;
  if (on('tashkeel')) src = src.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
  if (on('ignorecase')) src = src.toLowerCase();
  const tokens = (src.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).filter((w) => w.length > 1);
  const counts = new Map();
  tokens.forEach((w) => {
    if (on('stop') && STOP_WORDS.has(w)) return;
    counts.set(w, (counts.get(w) || 0) + 1);
  });
  const total = Array.from(counts.values()).reduce((a, b) => a + b, 0);
  const rows = Array.from(counts.entries())
    .filter(([, c]) => c >= min)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ar'))
    .slice(0, top);
  const max = rows.length ? rows[0][1] : 1;
  const html = '<div class="rep-wrap"><table class="rep-table"><thead><tr>' +
    '<th>الكلمة</th><th>التكرار</th><th>النسبة</th><th style="width:34%">الوزن</th></tr></thead><tbody>' +
    (rows.length
      ? rows.map(([w, c]) => {
          const pct = total ? ((c / total) * 100).toFixed(1) : '0';
          return '<tr><td class="word">' + esc(w) + '</td><td class="num">' + fmtInt(c) + '</td>' +
            '<td class="num">' + pct + '%</td><td><div class="rep-bar" style="width:' +
            Math.max(4, Math.round((c / max) * 100)) + '%"></div></td></tr>';
        }).join('')
      : '<tr><td colspan="4" style="color:var(--dim)">لا توجد كلمات مطابقة للشروط.</td></tr>') +
    '</tbody></table></div>';
  const out = rows.map(([w, c]) => w + '\t' + c).join('\n');
  return {
    html,
    out,
    stats: [
      ['الكلمات', fmtInt(tokens.length)],
      ['كلمات مختلفة', fmtInt(counts.size)],
      ['أكثر كلمة', rows.length ? rows[0][0] + ' (' + fmtInt(rows[0][1]) + ')' : '—'],
      ['صفوف معروضة', fmtInt(rows.length)],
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
        <div class="panel-title"><span class="step">١</span> عدّ تكرارات الكلمات</div>
        <p class="panel-sub">جدول مرتّب من الأكثر تكرارًا إلى الأقل، مع النسبة من إجمالي الكلمات.</p>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" dir="auto" rows="9" spellcheck="false" placeholder="الصق نصًا هنا…"></textarea>
          <span class="hint">يمكنك تجاهل كلمات الوقف الشائعة (في، من، على…) لترى الكلمات المهمة فقط.</span>
        </div>
        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="ignorecase" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تجاهل حالة الأحرف</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="tashkeel" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تجاهل التشكيل</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="stop" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تجاهل كلمات الوقف الشائعة</label></div>
        </div>
        <div class="field">
          <div class="row-2"><div style="display:flex;flex-direction:column;gap:6px"><span class="hint" style="font-size:12.5px">أقل تكرار يظهر</span><input type="number" id="min" value="1" min="1" max="100" step="1"></div><div style="display:flex;flex-direction:column;gap:6px"><span class="hint" style="font-size:12.5px">أقصى عدد صفوف</span><input type="number" id="top" value="50" min="5" max="300" step="1"></div></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} عدّ التكرارات</button>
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
