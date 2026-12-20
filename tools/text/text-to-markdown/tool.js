/* أداة: تحويل النص إلى Markdown */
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

function isListItem(l) {
  return /^([-\u2022*\u2013\u2014]|\d+[.)])\s+/.test(l);
}

function mdListItem(l) {
  if (/^\d+[.)]\s+/.test(l)) return l.replace(/^(\d+)[.)]\s+/, '$1. ');
  return '- ' + l.replace(/^[-\u2022*\u2013\u2014]\s+/, '');
}

function compute(root) {
  const text = txt(root, 'in');
  if (!text.trim()) return { notice: EMPTY };
  const doHead = on(root, 'head');
  const doList = on(root, 'list');
  const doQuote = on(root, 'quote');
  const oneLine = on(root, 'oneline');
  const escOn = on(root, 'escape');
  const blocks = text.split(/\r\n\s*\r\n|\r\r|\n\s*\n/);
  let heads = 0;
  let items = 0;
  const outBlocks = blocks.map((block) => {
    let lines = block.split(/\r\n|\r|\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return '';
    if (escOn) lines = lines.map((l) => l.replace(/([*_`])/g, '\\$1'));
    const md = [];
    if (doHead && lines.length > 1) {
      const f = lines[0];
      if (f.length <= 70 && !/[.!?\u061F\u060C:\u061B]$/.test(f) && !isListItem(f)) {
        md.push('## ' + f, '');
        heads += 1;
        lines = lines.slice(1);
      }
    }
    let para = [];
    const flush = () => {
      if (para.length) {
        md.push(para.join(' '), '');
        para = [];
      }
    };
    lines.forEach((l) => {
      if (doList && isListItem(l)) {
        flush();
        md.push(mdListItem(l));
        items += 1;
        return;
      }
      if (doQuote && /^[>\u00BB]/.test(l)) {
        flush();
        md.push('> ' + l.replace(/^[>\u00BB]\s*/, ''), '');
        return;
      }
      if (oneLine) {
        flush();
        md.push(l, '');
        return;
      }
      para.push(l);
    });
    flush();
    return md.join('\n').trim();
  }).filter(Boolean);
  if (!outBlocks.length) return { notice: 'لم أجد نصًا لتحويله.' };
  return {
    out: outBlocks.join('\n\n'),
    name: 'نص.md',
    mime: 'text/markdown;charset=utf-8',
    fileLabel: 'تنزيل ملف Markdown',
    stats: [
      ['الفقرات', fmtInt(outBlocks.length)],
      ['العناوين', fmtInt(heads)],
      ['عناصر القوائم', fmtInt(items)],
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
        <div class="panel-title"><span class="step">١</span> تحويل النص إلى Markdown</div>
        <p class="panel-sub">التحويل تقديري: راجع الناتج، فالسطر القصير قد يصبح عنوانًا حتى لو لم تقصده.</p>
        <div class="field">
          <label>النص</label>
          <textarea id="in" dir="auto" rows="11" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
          <span class="hint">الفقرات مفصولة بسطر فارغ، والقوائم تبدأ بـ - أو 1.</span>
        </div>        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="head" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تحويل الأسطر القصيرة إلى عناوين</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="list" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تحويل النقاط إلى قوائم</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="quote" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تحويل الأسطر المقتبسة إلى اقتباس</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="oneline" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> كل سطر فقرة مستقلة</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="escape" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> حماية رموز النجمة والشرطة السفلية</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('code', 18)} تحويل إلى Markdown</button>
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
