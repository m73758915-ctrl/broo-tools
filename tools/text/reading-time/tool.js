/* أداة: حساب وقت القراءة والإلقاء */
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

function fmtDur(sec) {
  const s0 = Math.max(0, Math.round(sec));
  const h = Math.floor(s0 / 3600);
  const m = Math.floor((s0 % 3600) / 60);
  const s = s0 % 60;
  if (h) return h + ' س ' + m + ' د';
  if (m) return s ? m + ' د ' + s + ' ث' : m + ' دقيقة';
  return s + ' ثانية';
}

function compute(root) {
  const text = txt(root, 'in');
  if (!text.trim()) return { notice: EMPTY };
  const wpm = numVal(root, 'wpm', 200, 50, 1200);
  const words = wordCount(text);
  const chars = text.replace(/\s/g, '').length;
  const rows = [[130, 'قراءة متأنية'], [200, 'قراءة عادية'], [250, 'قراءة سريعة'], [300, 'قراءة سريعة جدًا']];
  const html = '<div class="rt-wrap"><table class="rt-table"><thead><tr><th>السرعة</th><th>كلمة/دقيقة</th><th>الوقت</th></tr></thead><tbody>' +
    rows.map(([w, label]) => '<tr' + (w === wpm ? ' class="on"' : '') + '><td>' + label + '</td><td class="num">' + w + '</td><td class="num">' + fmtDur((words / w) * 60) + '</td></tr>').join('') +
    '<tr><td>إلقاء أمام جمهور</td><td class="num">140</td><td class="num">' + fmtDur((words / 140) * 60) + '</td></tr>' +
    '</tbody></table></div>';
  const mine = fmtDur((words / wpm) * 60);
  const talk = fmtDur((words / 140) * 60);
  return {
    html,
    out: 'الكلمات: ' + words + '\nالحروف بلا مسافات: ' + chars + '\nوقت القراءة عند ' + wpm + ' كلمة/دقيقة: ' + mine + '\nوقت الإلقاء أمام جمهور: ' + talk + '\nعدد الشرائح المقترح: ' + Math.max(1, Math.ceil(words / 50)),
    showOut: false,
    stats: [
      ['الكلمات', fmtInt(words)],
      ['وقت القراءة', mine],
      ['وقت الإلقاء', talk],
      ['الشرائح المقترحة', fmtInt(Math.max(1, Math.ceil(words / 50)))],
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
        <div class="panel-title"><span class="step">١</span> حساب وقت القراءة والإلقاء</div>
        <p class="panel-sub">يعتمد على متوسط الكلمات في الدقيقة: 200 للقراءة العادية و140 للإلقاء.</p>
        <div class="field">
          <label>النص</label>
          <textarea id="in" dir="auto" rows="9" spellcheck="false" placeholder="الصق النص هنا…"></textarea>
          <span class="hint">الصق المقال أو الخطاب، وسرعتك الخاصة تُعدّل من الحقل أدناه.</span>
        </div>        <div class="field">
          <label>سرعة قراءتك (كلمة في الدقيقة)</label>
          <input type="number" id="wpm" dir="auto" placeholder="200" value="200" data-def="200" inputmode="numeric">
          <span class="hint">السرعة الشائعة للقراءة العربية نحو 180 إلى 220.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('calc', 18)} احسب الوقت</button>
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
