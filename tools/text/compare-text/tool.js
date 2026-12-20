import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'نتيجة-المقارنة.txt';


function getInput(root) {
  const a = root.querySelector('#in') ? root.querySelector('#in').value : '';
  const b = root.querySelector('#in2') ? root.querySelector('#in2').value : '';
  return a + b;
}
function lcsDiff(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const rows = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { rows.push(['same', a[i]]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { rows.push(['del', a[i]]); i++; }
    else { rows.push(['add', b[j]]); j++; }
  }
  while (i < n) { rows.push(['del', a[i]]); i++; }
  while (j < m) { rows.push(['add', b[j]]); j++; }
  return rows;
}



function compute(text, root) {
  const on = (id) => root.querySelector('#' + id).checked;
  const a0 = root.querySelector('#in').value;
  const b0 = root.querySelector('#in2').value;
  const prep = (s) => {
    let lines = s.split(/\r\n|\r|\n/);
    if (on('dropempty')) lines = lines.filter((l) => l.trim().length);
    return lines.map((l) => {
      let v = l;
      if (on('trim')) v = v.replace(/\s+/g, ' ').trim();
      if (on('ignorecase')) v = v.toLowerCase();
      return v;
    });
  };
  const a = prep(a0);
  const b = prep(b0);
  if (!a.length && !b.length) return { notice: 'النصان فارغان — اكتب نصًا في كل حقل.' };
  if (a.length * b.length > 4000000) {
    return { notice: 'النصان طويلان جدًا للمقارنة سطرًا بسطر. جرّب جزءًا أصغر من النص.' };
  }
  const rows = lcsDiff(a, b);
  let add = 0;
  let del = 0;
  let same = 0;
  const html = rows.map(([kind, line]) => {
    if (kind === 'add') add += 1;
    else if (kind === 'del') del += 1;
    else same += 1;
    const sign = kind === 'add' ? '+' : kind === 'del' ? '−' : '·';
    const cls = kind === 'add' ? 'diff-add' : kind === 'del' ? 'diff-del' : 'diff-same';
    return '<div class="diff-line ' + cls + '"><span class="d-sign">' + sign + '</span><span class="d-text">' +
      esc(line === '' ? ' ' : line) + '</span></div>';
  }).join('');
  const total = add + del + same;
  const similarity = total ? Math.round((same / total) * 1000) / 10 : 100;
  const out = rows.map(([kind, line]) => (kind === 'add' ? '+ ' : kind === 'del' ? '- ' : '  ') + line).join('\n');
  return {
    html: '<div class="diff-list">' + html + '</div>',
    out,
    stats: [
      ['أسطر مضافة', fmtInt(add)],
      ['أسطر محذوفة', fmtInt(del)],
      ['أسطر مشتركة', fmtInt(same)],
      ['نسبة التشابه', similarity + '%'],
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
        <div class="panel-title"><span class="step">١</span> مقارنة نصين</div>
        <p class="panel-sub">يقارن النصين سطرًا بسطر ويُظهر ما أُضيف وما حُذف وما بقي كما هو.</p>
        <div class="field">
          <label for="in">النص الأول (الأصلي)</label>
          <textarea id="in" dir="auto" rows="7" spellcheck="false" placeholder="الصق النص الأصلي هنا…"></textarea>
        </div>
        <div class="field">
          <label for="in2">النص الثاني (المعدّل)</label>
          <textarea id="in2" dir="auto" rows="7" spellcheck="false" placeholder="الصق النص المعدّل هنا…"></textarea>
        </div>
        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="ignorecase" style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تجاهل حالة الأحرف</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="trim" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تجاهل المسافات الزائدة</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="dropempty" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تجاهل الأسطر الفارغة</label></div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('search', 18)} قارن النصين</button>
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
      const text = getInput(root);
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
