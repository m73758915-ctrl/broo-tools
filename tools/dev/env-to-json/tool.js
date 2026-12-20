import { el, icon, esc, toast, downloadBlob, fmtInt } from '/js/core/ui.js';

function copyText(text) {
  if (!text) { toast('لا يوجد نص لنسخه.', 'err'); return; }
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast('تم النسخ.', 'ok'), () => toast('تعذّر النسخ.', 'err'));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('تم النسخ.', 'ok'); } catch (_) { toast('تعذّر النسخ.', 'err'); }
    ta.remove();
  }
}

function parseEnv(src) {
  const out = {};
  const lines = String(src).replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (!line.trim() || /^\s*#/.test(line)) continue;
    line = line.replace(/^\s*export\s+/, '');
    const eq = line.indexOf('=');
    if (eq < 1) throw new Error('السطر ' + (i + 1) + ' ليس بصيغة KEY=VALUE.');
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_.]*$/.test(key)) throw new Error('اسم متغيّر غير صالح في السطر ' + (i + 1) + ': ' + key);
    let raw = line.slice(eq + 1).trim();

    if (raw.startsWith('"')) {
      let value = '';
      let j = 1;
      let closed = false;
      for (; j < raw.length; j++) {
        if (raw[j] === '\\') {
          const n = raw[j + 1];
          value += n === 'n' ? '\n' : n === 't' ? '\t' : n === 'r' ? '\r' : n === '"' ? '"' : n === '\\' ? '\\' : n;
          j++;
          continue;
        }
        if (raw[j] === '"') { closed = true; break; }
        value += raw[j];
      }
      if (!closed) {
        // اقتباس متعدد الأسطر
        while (++i < lines.length) {
          const nxt = lines[i];
          const end = nxt.indexOf('"');
          if (end >= 0) { value += '\n' + nxt.slice(0, end); closed = true; break; }
          value += '\n' + nxt;
        }
        if (!closed) throw new Error('اقتباس مزدوج غير مغلق عند ' + key);
      }
      out[key] = value;
      continue;
    }
    if (raw.startsWith("'")) {
      const end = raw.indexOf("'", 1);
      if (end < 0) throw new Error('اقتباس مفرد غير مغلق عند ' + key);
      out[key] = raw.slice(1, end);
      continue;
    }
    raw = raw.replace(/\s+#.*$/, '').trim();
    out[key] = raw;
  }
  return out;
}

function coerce(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (/^(true|false)$/i.test(v)) out[k] = v.toLowerCase() === 'true';
    else if (/^-?\d+(\.\d+)?$/.test(v)) out[k] = Number(v);
    else if (/^(null|~)$/i.test(v)) out[k] = null;
    else out[k] = v;
  }
  return out;
}

function toEnv(obj) {
  return Object.entries(obj).map(([k, v]) => {
    if (v === null || v === undefined) return k + '=';
    if (typeof v === 'object') return k + '=' + JSON.stringify(v);
    const s = String(v);
    if (/[\s#"'\n=]/.test(s) || s === '') return k + '="' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
    return k + '=' + s;
  }).join('\n') + '\n';
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الاتجاه</div>
        <div class="seg" id="dir">
          <button data-dir="e2j" class="is-active">.env ← JSON</button>
          <button data-dir="j2e">JSON ← .env</button>
        </div>
        <div class="row-2" style="margin-top:18px">
          <div class="field">
            <label for="mode">القيم في JSON</label>
            <select id="mode">
              <option value="string" selected>نصوص كما هي</option>
              <option value="typed">أرقام ومنطقية تلقائيًا</option>
            </select>
          </div>
          <div class="field">
            <label>خيارات</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted);height:46px">
              <input type="checkbox" id="sort"> ترتيب المفاتيح أبجديًا
            </label>
          </div>
        </div>
        <div class="field">
          <label for="in" id="in-label">ملف .env</label>
          <textarea id="in" rows="9" spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace" placeholder="API_URL=https://example.com&#10;DEBUG=true&#10;APP_NAME=&quot;أدوات برو&quot;&#10;# تعليق"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} تحويل</button>
          <button class="btn btn-ghost" id="sample">مثال</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:16px">
          <label for="out" id="out-label">JSON</label>
          <textarea id="out" rows="11" readonly spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ النتيجة</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل الملف</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');
    let dir = 'e2j';

    const samples = {
      e2j: '# إعدادات التطبيق\nAPP_NAME="أدوات برو"\nAPI_URL=https://example.com/api\nDEBUG=true\nMAX_UPLOAD_MB=25\nOWNER=m73758915\n',
      j2e: '{\n  "APP_NAME": "أدوات برو",\n  "API_URL": "https://example.com/api",\n  "DEBUG": true,\n  "MAX_UPLOAD_MB": 25\n}',
    };

    function setDir(next) {
      dir = next;
      ws.querySelectorAll('#dir button').forEach((b) => b.classList.toggle('is-active', b.dataset.dir === next));
      $('#in-label').textContent = next === 'e2j' ? 'ملف .env' : 'JSON';
      $('#out-label').textContent = next === 'e2j' ? 'JSON' : 'ملف .env';
      input.placeholder = next === 'e2j' ? 'API_URL=https://example.com\nDEBUG=true' : '{ "DEBUG": true }';
      input.value = ''; out.value = ''; stats.textContent = ''; errHost.replaceChildren();
      $('#mode').disabled = next !== 'e2j';
    }

    function run() {
      errHost.replaceChildren();
      if (!input.value.trim()) { out.value = ''; stats.textContent = ''; toast('ألصق النص أولًا.', 'err'); return; }
      try {
        if (dir === 'e2j') {
          let obj = parseEnv(input.value);
          if ($('#mode').value === 'typed') obj = coerce(obj);
          const keys = Object.keys(obj);
          if ($('#sort').checked) {
            const sorted = {};
            keys.slice().sort((a, b) => a.localeCompare(b)).forEach((k) => { sorted[k] = obj[k]; });
            obj = sorted;
          }
          out.value = JSON.stringify(obj, null, 2);
          stats.innerHTML = `<span>المتغيّرات: <b>${fmtInt(Object.keys(obj).length)}</b></span><span>الحجم: <b>${fmtInt(out.value.length)}</b> حرفًا</span>`;
        } else {
          let obj;
          try { obj = JSON.parse(input.value); } catch (e) { throw new Error('JSON غير صالح: ' + e.message); }
          if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('يجب أن يكون JSON كائنًا بمفاتيح وقيم.');
          let entries = Object.entries(obj);
          if ($('#sort').checked) entries.sort((a, b) => a[0].localeCompare(b[0]));
          out.value = toEnv(Object.fromEntries(entries));
          stats.innerHTML = `<span>المتغيّرات: <b>${fmtInt(entries.length)}</b></span><span>الأسطر: <b>${fmtInt(out.value.trim().split('\n').length)}</b></span>`;
        }
      } catch (err) {
        out.value = ''; stats.textContent = '';
        errHost.replaceChildren(el(`<div class="error">${esc(err.message)}</div>`));
      }
    }

    ws.querySelectorAll('#dir button').forEach((b) => { b.onclick = () => setDir(b.dataset.dir); });
    $('#go').onclick = run;
    $('#sample').onclick = () => { input.value = samples[dir]; run(); };
    $('#clear').onclick = () => { input.value = ''; out.value = ''; stats.textContent = ''; errHost.replaceChildren(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا توجد نتيجة لتنزيلها.', 'err'); return; }
      downloadBlob(new Blob([out.value + '\n'], { type: 'text/plain;charset=utf-8' }), dir === 'e2j' ? 'بيئة.json' : 'بيئة.env');
    };
    ['#mode', '#sort'].forEach((s) => { $(s).onchange = () => { if (out.value) run(); }; });
    input.addEventListener('input', () => { if (out.value) run(); });
    setDir('e2j');
  },
};
