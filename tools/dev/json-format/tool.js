import { el, icon, esc, toast, downloadBlob, fmtInt } from '/js/core/ui.js';

function copyText(text) {
  if (!text) { toast('لا يوجد نص لنسخه.', 'err'); return; }
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast('تم النسخ.', 'ok'), () => toast('تعذّر النسخ.', 'err'));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('تم النسخ.', 'ok'); } catch (_) { toast('تعذّر النسخ.', 'err'); }
    ta.remove();
  }
}

/** عمق الكائن وعدد المفاتيح. */
function shape(v) {
  let keys = 0, depth = 0;
  const walk = (x, d) => {
    depth = Math.max(depth, d);
    if (Array.isArray(x)) x.forEach((y) => walk(y, d + 1));
    else if (x && typeof x === 'object') {
      const ks = Object.keys(x);
      keys += ks.length;
      ks.forEach((k) => walk(x[k], d + 1));
    }
  };
  walk(v, 0);
  return { keys, depth };
}

function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') {
    const out = {};
    Object.keys(v).sort((a, b) => a.localeCompare(b, 'ar')).forEach((k) => { out[k] = sortKeys(v[k]); });
    return out;
  }
  return v;
}

/** موضع الخطأ من رسالة المحرّك: سطر وعمود، أو إزاحة. */
function errorSpot(text, message) {
  const lc = message.match(/line (\d+) column (\d+)/i);
  if (lc) return { line: Number(lc[1]), col: Number(lc[2]) };
  if (/Unexpected end of JSON input|Unterminated/i.test(message)) {
    const before = text.split('\n');
    return { line: before.length, col: before[before.length - 1].length + 1 };
  }
  const pos = message.match(/position (\d+)/i);
  if (pos) {
    const idx = Math.min(Number(pos[1]), text.length);
    const before = text.slice(0, idx).split('\n');
    return { line: before.length, col: before[before.length - 1].length + 1 };
  }
  return null;
}

function describe(message) {
  const m = String(message);
  if (/Unexpected end of JSON input|Unterminated/i.test(m)) return 'انتهى النص قبل اكتمال JSON.';
  if (/Unexpected token/i.test(m)) return 'رمز غير متوقع في هذا الموضع.';
  if (/Expected ',' or '}'/i.test(m)) return 'مطلوب فاصلة أو قوس إغلاق هنا.';
  if (/Expected property name|double-quoted property name/i.test(m)) return 'اسم الخاصية يجب أن يكون بين علامتي تنصيص.';
  if (/Expected ':'/i.test(m)) return 'مطلوب نقطتان (:) بعد اسم الخاصية.';
  if (/Expected double-quoted property name/i.test(m)) return 'اسم الخاصية يجب أن يكون بين علامتي تنصيص.';
  if (/Bad control character|control character/i.test(m)) return 'يوجد محرف تحكّم غير مسموح داخل النص.';
  if (/Bad escaped character/i.test(m)) return 'هروب (\\\\) غير صالح داخل النص.';
  if (/Unexpected non-whitespace/i.test(m)) return 'يوجد نص زائد بعد نهاية JSON.';
  return 'النص ليس JSON صالحًا.';
}

/** إصلاحات شائعة قبل إعادة المحاولة. */
function repair(src) {
  let s = src.replace(/^\uFEFF/, '');
  s = s.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  s = s.replace(/,\s*([}\]])/g, '$1');
  s = s.replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":');
  s = s.replace(/'((?:[^'\\]|\\.)*)'/g, (_, body) => JSON.stringify(body.replace(/\\'/g, "'").replace(/"/g, '\\"')));
  s = s.replace(/(?<![\w"'])\bTrue\b/g, 'true').replace(/(?<![\w"'])\bFalse\b/g, 'false')
       .replace(/(?<![\w"'])\bNone\b/g, 'null').replace(/(?<![\w"'])\bundefined\b/g, 'null');
  return s;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> ألصق JSON أو حمّل ملفًا</div>
        <div class="field">
          <textarea id="in" rows="9" spellcheck="false" dir="ltr" placeholder='{"الاسم":"محمد","المهارات":["HTML","CSS"],"المستوى":3}' dir="ltr"></textarea>
          <span class="hint">يقبل أي JSON صالح: كائن، مصفوفة، أو قيمة واحدة. لا يغادر النص جهازك.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} تنسيق</button>
          <button class="btn btn-ghost" id="minify">تصغير</button>
          <button class="btn btn-ghost" id="sort">ترتيب المفاتيح</button>
          <label class="btn btn-ghost" style="cursor:pointer">${icon('upload', 17)} تحميل ملف<input type="file" id="file" accept=".json,.txt,application/json,text/plain" hidden></label>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="row-2" style="margin-top:18px">
          <div class="field">
            <label for="indent">المسافة البادئة</label>
            <select id="indent">
              <option value="2" selected>مسافتان</option>
              <option value="4">أربع مسافات</option>
              <option value="1">مسافة واحدة</option>
              <option value="tab">جدولة (Tab)</option>
            </select>
          </div>
          <div class="field">
            <label>خيارات</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
              <input type="checkbox" id="fix" checked> محاولة إصلاح الأخطاء الشائعة تلقائيًا
            </label>
          </div>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:6px">
          <label for="out">النتيجة</label>
          <textarea id="out" rows="12" readonly spellcheck="false" dir="ltr" placeholder="ستظهر النتيجة هنا…"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ النتيجة</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل ملف JSON</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');

    function indent() {
      const v = $('#indent').value;
      return v === 'tab' ? '\t' : Number(v);
    }

    function showError(text, message) {
      const spot = errorSpot(text, message);
      const lines = text.split('\n');
      let snippet = '';
      if (spot && lines[spot.line - 1] != null) {
        const line = lines[spot.line - 1];
        const start = Math.max(0, spot.col - 30);
        const part = line.slice(start, start + 70);
        snippet = `<div class="err-line" dir="ltr">${esc(part)}<br>${'&nbsp;'.repeat(Math.max(0, spot.col - 1 - start))}^</div>`;
      }
      errHost.replaceChildren(el(`
        <div class="error">
          <b>${esc(describe(message))}</b>
          ${spot ? `<div style="margin-top:6px">الموضع: السطر ${fmtInt(spot.line)}، العمود ${fmtInt(spot.col)}</div>` : ''}
          ${snippet}
        </div>`));
    }

    function render(value, extra) {
      const text = JSON.stringify(value, null, indent());
      out.value = text;
      const s = shape(value);
      stats.innerHTML = `<span>الحجم: <b>${fmtInt(text.length)}</b> حرفًا</span>
        <span>المفاتيح: <b>${fmtInt(s.keys)}</b></span>
        <span>العمق: <b>${fmtInt(s.depth)}</b></span>
        ${extra ? `<span>${extra}</span>` : ''}`;
    }

    function run(kind) {
      const raw = input.value;
      if (!raw.trim()) { errHost.replaceChildren(); out.value = ''; stats.textContent = ''; toast('ألصق نص JSON أولًا.', 'err'); return; }
      let value;
      let fixed = false;
      try {
        value = JSON.parse(raw);
      } catch (err) {
        if (!$('#fix').checked) { out.value = ''; stats.textContent = ''; showError(raw, err.message); return; }
        try {
          value = JSON.parse(repair(raw));
          fixed = true;
        } catch (_) {
          out.value = ''; stats.textContent = '';
          showError(raw, err.message);
          return;
        }
      }
      errHost.replaceChildren();
      const note = fixed ? 'أُصلح النص تلقائيًا' : '';
      if (kind === 'minify') {
        const text = JSON.stringify(value);
        out.value = text;
        const s = shape(value);
        stats.innerHTML = `<span>الحجم: <b>${fmtInt(text.length)}</b> حرفًا</span><span>المفاتيح: <b>${fmtInt(s.keys)}</b></span>${note ? `<span>${note}</span>` : ''}`;
        return;
      }
      if (kind === 'sort') { render(sortKeys(value), note); return; }
      render(value, note);
    }

    $('#go').onclick = () => run('format');
    $('#minify').onclick = () => run('minify');
    $('#sort').onclick = () => run('sort');
    $('#clear').onclick = () => {
      input.value = ''; out.value = ''; stats.textContent = ''; errHost.replaceChildren(); input.focus();
    };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا توجد نتيجة لتنزيلها.', 'err'); return; }
      downloadBlob(new Blob([out.value], { type: 'application/json;charset=utf-8' }), 'منسّق.json');
    };
    $('#indent').onchange = () => { if (out.value) run('format'); };
    $('#file').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => { input.value = String(r.result); run('format'); };
      r.onerror = () => toast('تعذّرت قراءة الملف.', 'err');
      r.readAsText(f);
      e.target.value = '';
    };
    input.addEventListener('paste', () => setTimeout(() => run('format'), 0));
  },
};
