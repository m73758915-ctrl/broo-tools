/* أداة: تنسيق نص واتساب */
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

function toWhatsapp(text) {
  return text.split(/\r\n|\r|\n/).map((line) => {
    let l = line;
    if (/^\s{0,3}#{1,6}\s+/.test(l)) l = '*' + l.replace(/^\s{0,3}#{1,6}\s+/, '').replace(/\s+$/, '') + '*';
    l = l.replace(/^(\s*)[-*+]\s+/, '$1\u2022 ');
    l = l.replace(/\*\*(.+?)\*\*/g, '*$1*');
    l = l.replace(/__(.+?)__/g, '*$1*');
    l = l.replace(/~~(.+?)~~/g, '~$1~');
    l = l.replace(/`([^`\n]+)`/g, '```$1```');
    l = l.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '$1');
    l = l.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)');
    return l;
  }).join('\n');
}

function toMarkdown(text) {
  return text.split(/\r\n|\r|\n/).map((line) => {
    let l = line;
    l = l.replace(/```([^`\n]+)```/g, '`$1`');
    l = l.replace(/~([^~\n]+)~/g, '~~$1~~');
    l = l.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1**$2**');
    l = l.replace(/(^|[^_\p{L}\p{N}])_([^_\n]+)_(?!_)/gu, '$1*$2*');
    l = l.replace(/^(\s*)\u2022\s+/, '$1- ');
    return l;
  }).join('\n');
}

function compute(root) {
  const text = txt(root, 'in');
  if (!text.trim()) return { notice: EMPTY };
  const dir = segVal(root, 'dir') || 'md2wa';
  const out = dir === 'wa2md' ? toMarkdown(text) : toWhatsapp(text);
  return {
    out,
    stats: [
      ['الأسطر', fmtInt(lineCount(text))],
      ['الاتجاه', dir === 'wa2md' ? 'واتساب ← Markdown' : 'Markdown ← واتساب'],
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
        <div class="panel-title"><span class="step">١</span> تنسيق نص واتساب</div>
        <p class="panel-sub">واتساب يستخدم *غامق* و_مائل_ و~يتوسطه خط~ وثلاث شرطات مائلة عكسية للنص الثابت، وهي مختلفة عن Markdown.</p>
        <div class="field">
          <label>النص</label>
          <textarea id="in" dir="auto" rows="9" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
          <span class="hint">الصق النص المنسّق، وستحصل على النسخة الجاهزة للصق في واتساب.</span>
        </div>        <div class="field">
          <label></label>
          <div class="seg" id="dir"><button data-v="md2wa" class="is-active" type="button">من Markdown إلى واتساب</button><button data-v="wa2md" type="button">من واتساب إلى Markdown</button></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} تحويل التنسيق</button>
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
