/* أداة: استخراج الأرقام من النص */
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

function parseNum(s) {
  let t = arDigits(s).replace(/\u2212/g, '-');
  if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else t = t.replace(',', '.');
  const n = parseFloat(t);
  return isFinite(n) ? n : NaN;
}

function compute(root) {
  const text = txt(root, 'in');
  if (!text.trim()) return { notice: EMPTY };
  const kind = segVal(root, 'kind') || 'int';
  const uniq = on(root, 'uniq');
  const ar = on(root, 'ar');
  const D = ar ? '[0-9\u0660-\u0669]' : '[0-9]';
  let body = D + '+';
  if (kind !== 'int') body += '(?:[.,]' + D + '+)?';
  if (kind === 'signed') body = '[-+\u2212]?' + body;
  const re = new RegExp(body, 'g');
  const all = text.match(re) || [];
  if (!all.length) return { notice: 'لم أجد أرقامًا في النص بهذا الشكل.' };
  let items = all;
  if (uniq) {
    const seen = new Set();
    items = all.filter((s) => {
      const v = parseNum(s);
      const key = isFinite(v) ? String(v) : s;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  const nums = all.map(parseNum).filter((n) => isFinite(n));
  const sum = nums.reduce((a, b) => a + b, 0);
  const min = nums.reduce((a, b) => Math.min(a, b), nums.length ? nums[0] : 0);
  const max = nums.reduce((a, b) => Math.max(a, b), nums.length ? nums[0] : 0);
  const avg = nums.length ? sum / nums.length : 0;
  const r4 = (n) => Math.round(n * 10000) / 10000;
  return {
    out: items.join('\n'),
    stats: [
      ['عدد الأرقام', fmtInt(all.length)],
      ['بدون تكرار', fmtInt(items.length)],
      ['المجموع', fmtInt(r4(sum))],
      ['المتوسط', fmtInt(r4(avg))],
      ['الأصغر', fmtInt(r4(min))],
      ['الأكبر', fmtInt(r4(max))],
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
        <div class="panel-title"><span class="step">١</span> استخراج الأرقام من النص</div>
        <p class="panel-sub">يُهمل الأرقام الملتصقة بحروف الكلمات، ويأخذ الأعداد المفصولة وحدها.</p>
        <div class="field">
          <label>النص</label>
          <textarea id="in" dir="auto" rows="9" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
          <span class="hint">مثال: «المبلغ 1200 والفائدة 3.5 والنسبة 12%».</span>
        </div>        <div class="field">
          <label></label>
          <div class="seg" id="kind"><button data-v="int" class="is-active" type="button">أعداد صحيحة</button><button data-v="decimal" type="button">مع الكسور</button><button data-v="signed" type="button">مع الإشارة</button></div>
        </div>        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="uniq" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> بدون تكرار</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="ar" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تضمين الأرقام العربية ٠١٢٣</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('calc', 18)} استخراج الأرقام</button>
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
