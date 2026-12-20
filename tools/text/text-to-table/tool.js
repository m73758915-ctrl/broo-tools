/* أداة: تحويل النص إلى جدول */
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

function splitRows(text, delim) {
  const lines = text.split(/\r\n|\r|\n/).filter((l) => l.trim() !== '');
  const cut = (line) => {
    if (delim === 'space') return line.trim().split(/\s+/);
    if (delim === 'comma') return line.split(/\s*[,\u060C]\s*/);
    if (delim === 'semicolon') return line.split(/\s*[;\u061B]\s*/);
    if (delim === 'tab') return line.split(/\t+/);
    if (delim === 'pipe') {
      const cells = line.split('|').map((c) => c.trim());
      while (cells.length && cells[0] === '') cells.shift();
      while (cells.length && cells[cells.length - 1] === '') cells.pop();
      return cells;
    }
    return line.split(delim);
  };
  return lines.map((l) => cut(l).map((c) => c.trim()));
}

function compute(root) {
  const text = txt(root, 'in');
  if (!text.trim()) return { notice: EMPTY };
  const delim = segVal(root, 'delim') || 'space';
  const withHead = on(root, 'header');
  const fmt = segVal(root, 'fmt') || 'md';
  const rows = splitRows(text, delim).filter((r) => r.length);
  if (!rows.length) return { notice: 'لم أجد صفوفًا في النص. جرّب فاصلًا آخر.' };
  const cols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const pad = rows.map((r) => {
    const c = r.slice(0, cols);
    while (c.length < cols) c.push('');
    return c;
  });
  const head = withHead ? pad[0] : null;
  const bodyRows = withHead ? pad.slice(1) : pad;
  const LIMIT = 300;
  let html = '<div class="tt-wrap"><table class="tt-table">';
  if (head) html += '<thead><tr>' + head.map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr></thead>';
  html += '<tbody>' + bodyRows.slice(0, LIMIT).map((r) => '<tr>' + r.map((c) => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  if (bodyRows.length > LIMIT) {
    html += '<p class="tt-note">تُعرض أول ' + LIMIT + ' صف فقط من ' + fmtInt(bodyRows.length) + ' صفًا. الناتج المنسوخ يحتوي كل الصفوف.</p>';
  }
  const mdRows = pad.map((r) => '| ' + r.map((c) => c.replace(/\|/g, '\\|')).join(' | ') + ' |');
  if (withHead) mdRows.splice(1, 0, '| ' + pad[0].map(() => '---').join(' | ') + ' |');
  const markdown = mdRows.join('\n');
  const csv = pad.map((r) => r.map((c) => (/[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c)).join(',')).join('\n');
  const htmlOut = '<table>\n' +
    (withHead ? '  <thead>\n    <tr>' + pad[0].map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr>\n  </thead>\n' : '') +
    '  <tbody>\n' + bodyRows.map((r) => '    <tr>' + r.map((c) => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('\n') +
    '\n  </tbody>\n</table>';
  const out = fmt === 'csv' ? csv : fmt === 'html' ? htmlOut : markdown;
  return {
    html,
    out,
    showOut: false,
    copyText: out,
    name: fmt === 'csv' ? 'جدول.csv' : fmt === 'html' ? 'جدول.html' : 'جدول.md',
    mime: fmt === 'csv' ? 'text/csv;charset=utf-8' : fmt === 'html' ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8',
    fileLabel: fmt === 'csv' ? 'تنزيل ملف CSV' : fmt === 'html' ? 'تنزيل ملف HTML' : 'تنزيل ملف Markdown',
    stats: [
      ['الأعمدة', fmtInt(cols)],
      ['الصفوف', fmtInt(bodyRows.length)],
      ['الصيغة', fmt === 'csv' ? 'CSV' : fmt === 'html' ? 'HTML' : 'Markdown'],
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
        <div class="panel-title"><span class="step">١</span> تحويل النص إلى جدول</div>
        <p class="panel-sub">كل سطر صف، وكل فاصل داخله يبدأ عمودًا جديدًا. المعاينة تظهر فوق، والناتج الجاهز للنسخ تحتها.</p>
        <div class="field">
          <label>النص</label>
          <textarea id="in" dir="auto" rows="9" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
          <span class="hint">مثال: الاسم، العمر، المدينة — كل سطر صف واحد.</span>
        </div>        <div class="field">
          <label></label>
          <div class="seg" id="delim"><button data-v="space" class="is-active" type="button">مسافة</button><button data-v="comma" type="button">فاصلة</button><button data-v="semicolon" type="button">فاصلة منقوطة</button><button data-v="tab" type="button">Tab</button><button data-v="pipe" type="button">خط عمودي</button></div>
        </div>        <div class="field">
          <label></label>
          <div class="seg" id="fmt"><button data-v="md" class="is-active" type="button">Markdown</button><button data-v="csv" type="button">CSV</button><button data-v="html" type="button">HTML</button></div>
        </div>        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="header" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> السطر الأول عنوان الأعمدة</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('layers', 18)} بناء الجدول</button>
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
