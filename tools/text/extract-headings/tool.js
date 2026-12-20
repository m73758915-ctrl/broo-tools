/* أداة: توليد عناوين من نص */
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
  const maxLen = numVal(root, 'max', 60, 10, 200);
  const style = segVal(root, 'style') || 'md';
  const lines = text.split(/\r\n|\r|\n/);
  const found = [];
  lines.forEach((raw, i) => {
    const l = raw.trim();
    if (!l) return;
    if (/^([-\u2022*\u2013\u2014]|\d+[.)])\s+/.test(l)) return;
    const words = l.split(/\s+/).length;
    if (l.length <= maxLen && words <= 12 && !/[.!?\u061F\u2026]$/.test(l)) {
      found.push({ n: i + 1, text: l.replace(/[:\u061B]\s*$/, '') });
    }
  });
  if (!found.length) {
    return { notice: 'لم أجد أسطرًا تصلح عناوين. جرّب رفع الحد الأقصى لطول العنوان.' };
  }
  const out = found.map((f, i) => (style === 'md' ? '## ' + f.text : style === 'num' ? (i + 1) + '. ' + f.text : '- ' + f.text)).join('\n');
  const html = '<div class="eh-wrap"><table class="eh-table"><thead><tr><th>العنوان</th><th>السطر</th></tr></thead><tbody>' +
    found.slice(0, 300).map((f) => '<tr><td class="eh-t">' + esc(f.text) + '</td><td class="num">' + fmtInt(f.n) + '</td></tr>').join('') +
    '</tbody></table></div>';
  return {
    html,
    out,
    stats: [
      ['عناوين مقترحة', fmtInt(found.length)],
      ['أطول عنوان', fmtInt(found.reduce((m, f) => Math.max(m, f.text.length), 0)) + ' محرف'],
      ['أسطر النص', fmtInt(lines.length)],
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
        <div class="panel-title"><span class="step">١</span> توليد عناوين من نص</div>
        <p class="panel-sub">يعطيك مسودة فهرس جاهزة، مع رقم السطر الذي جاء منه كل عنوان.</p>
        <div class="field">
          <label>النص</label>
          <textarea id="in" dir="auto" rows="11" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
          <span class="hint">الأسطر القصيرة التي لا تنتهي بنقطة أو علامة استفهام تُعدّ عناوين.</span>
        </div>        <div class="field">
          <label>أقصى طول للعنوان (محارف)</label>
          <input type="number" id="max" dir="auto" placeholder="60" value="60" data-def="60" inputmode="numeric">
        </div>        <div class="field">
          <label></label>
          <div class="seg" id="style"><button data-v="md" class="is-active" type="button">Markdown</button><button data-v="num" type="button">مرقّمة</button><button data-v="list" type="button">نقطية</button></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} توليد العناوين</button>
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
