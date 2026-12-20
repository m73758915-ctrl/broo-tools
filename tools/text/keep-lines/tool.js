/* أداة: استخراج الأسطر التي تحتوي كلمة */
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

function buildTests(root) {
  const raw = txt(root, 'terms');
  const terms = raw.split(/[,\n\u060C;\u061B]/).map((s) => s.trim()).filter(Boolean);
  if (!terms.length) return null;
  const ic = on(root, 'ic');
  const whole = on(root, 'whole');
  const rx = on(root, 'regex');
  const flags = ic ? 'iu' : 'u';
  return terms.map((t) => {
    if (rx) {
      const re = new RegExp(t, flags);
      return (l) => re.test(l);
    }
    if (whole) {
      const safe = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp('(?<![\\p{L}\\p{N}_])' + safe + '(?![\\p{L}\\p{N}_])', flags);
      return (l) => re.test(l);
    }
    const needle = ic ? t.toLowerCase() : t;
    return (l) => (ic ? l.toLowerCase() : l).includes(needle);
  });
}

function prepare(root) {
  const text = txt(root, 'in');
  if (!text.trim()) return { notice: EMPTY };
  if (!txt(root, 'terms').trim()) return { notice: 'اكتب كلمة أو أكثر في حقل البحث، وافصل بينها بفاصلة.' };
  let tests;
  try {
    tests = buildTests(root);
  } catch (e) {
    return { notice: 'التعبير النمطي غير صالح: ' + (e && e.message ? e.message : '') };
  }
  if (!tests) return { notice: 'اكتب كلمة أو أكثر في حقل البحث.' };
  const mode = segVal(root, 'mode') || 'any';
  const hit = (l) => (mode === 'all' ? tests.every((t) => t(l)) : tests.some((t) => t(l)));
  return { lines: text.split(/\r\n|\r|\n/), hit };
}

function compute(root) {
  const p = prepare(root);
  if (p.notice) return p;
  const withNum = on(root, 'num');
  const kept = [];
  p.lines.forEach((l, i) => {
    if (p.hit(l)) kept.push(withNum ? (i + 1) + ': ' + l : l);
  });
  if (!kept.length) return { notice: 'لا يوجد سطر يطابق ما كتبت. جرّب كلمة أقصر أو أزل «الكلمة كاملة فقط».' };
  return {
    out: kept.join('\n'),
    stats: [
      ['أسطر مطابقة', fmtInt(kept.length)],
      ['إجمالي الأسطر', fmtInt(p.lines.length)],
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
        <div class="panel-title"><span class="step">١</span> استخراج الأسطر التي تحتوي كلمة</div>
        <p class="panel-sub">بحث فوري في نص طويل: الصق النص، اكتب الكلمة، وسترى الأسطر المطابقة وحدها.</p>
        <div class="field">
          <label>النص</label>
          <textarea id="in" dir="auto" rows="9" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
          <span class="hint">كل سطر يُفحص على حدة.</span>
        </div>        <div class="field">
          <label>الكلمات المطلوبة</label>
          <input type="text" id="terms" dir="auto" placeholder="كلمة، كلمة أخرى">
          <span class="hint">افصل بين الكلمات بفاصلة أو اكتبها في أسطر.</span>
        </div>        <div class="field">
          <label></label>
          <div class="seg" id="mode"><button data-v="any" class="is-active" type="button">أي كلمة</button><button data-v="all" type="button">كل الكلمات معًا</button></div>
        </div>        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="ic" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تجاهل حالة الأحرف</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="whole" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> الكلمة كاملة فقط</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="regex" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تعبير نمطي (Regex)</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="num" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> إضافة رقم السطر</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('search', 18)} استخراج الأسطر</button>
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
