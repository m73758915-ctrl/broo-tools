/* أداة: دمج نصين بالتناوب */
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
  const a = txt(root, 'in');
  const b = txt(root, 'in2');
  if (!a.trim() || !b.trim()) return { notice: 'الصق النص الأول والنص الثاني في الحقلين أولًا.' };
  const unit = segVal(root, 'unit') || 'lines';
  const startB = on(root, 'startb');
  const mode = segVal(root, 'len') || 'fill';
  const sepIn = txt(root, 'sep');
  const A = unit === 'words' ? a.trim().split(/\s+/) : a.split(/\r\n|\r|\n/);
  const B = unit === 'words' ? b.trim().split(/\s+/) : b.split(/\r\n|\r|\n/);
  const sep = sepIn !== '' ? sepIn : (unit === 'words' ? ' ' : '\n');
  const first = startB ? B : A;
  const second = startB ? A : B;
  const min = Math.min(A.length, B.length);
  const max = Math.max(A.length, B.length);
  const res = [];
  for (let i = 0; i < max; i += 1) {
    if (mode === 'stop' && i >= min) break;
    if (i < first.length) res.push(first[i]);
    if (i < second.length) res.push(second[i]);
  }
  return {
    out: res.join(sep),
    stats: [
      ['أجزاء الناتج', fmtInt(res.length)],
      ['أجزاء النص الأول', fmtInt(A.length)],
      ['أجزاء النص الثاني', fmtInt(B.length)],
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
        <div class="panel-title"><span class="step">١</span> دمج نصين بالتناوب</div>
        <p class="panel-sub">مفيد لدمج قائمتين أو سؤالين مع أجوبتهما في نص واحد.</p>
        <div class="field">
          <label>النص الأول</label>
          <textarea id="in" dir="auto" rows="7" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
        </div>        <div class="field">
          <label>النص الثاني</label>
          <textarea id="in2" dir="auto" rows="7" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
        </div>        <div class="field">
          <label></label>
          <div class="seg" id="unit"><button data-v="lines" class="is-active" type="button">سطر بسطر</button><button data-v="words" type="button">كلمة بكلمة</button></div>
        </div>        <div class="field">
          <label></label>
          <div class="seg" id="len"><button data-v="fill" class="is-active" type="button">أكمل النص الأطول</button><button data-v="stop" type="button">توقّف عند الأقصر</button></div>
        </div>        <div class="field">
          <label>الفاصل بين الأجزاء</label>
          <input type="text" id="sep" dir="auto" placeholder="اتركه فارغًا لسطر جديد">
          <span class="hint">يمكنك كتابة مسافة أو « | » أو أي فاصل.</span>
        </div>        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="startb" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> ابدأ بالنص الثاني</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('merge', 18)} دمج بالتناوب</button>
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
