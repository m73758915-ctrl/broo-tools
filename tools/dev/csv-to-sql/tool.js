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

function detectDelimiter(text) {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/)[0] || '';
  const cands = [',', ';', '\t', '|'];
  let best = ',', bestCount = -1;
  cands.forEach((d) => {
    let count = 0, inQ = false;
    for (const ch of firstLine) {
      if (ch === '"') inQ = !inQ;
      else if (ch === d && !inQ) count++;
    }
    if (count > bestCount) { bestCount = count; best = d; }
  });
  return best;
}

function parseDelimited(text, delim) {
  const rows = [];
  let row = [], field = '', i = 0, inQ = false;
  const s = text.replace(/^\uFEFF/, '');
  while (i < s.length) {
    const c = s[i];
    if (inQ) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQ = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"' && field === '') { inQ = true; i++; continue; }
    if (c === delim) { row.push(field); field = ''; i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
    field += c; i++;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

function inferTypes(rows) {
  const width = Math.max(...rows.map((r) => r.length));
  return Array.from({ length: width }, (_, c) => {
    const vals = rows.map((r) => (r[c] == null ? '' : r[c])).filter((v) => v !== '');
    if (!vals.length) return 'TEXT';
    if (vals.every((v) => /^-?\d+$/.test(v))) return 'INTEGER';
    if (vals.every((v) => /^-?\d*\.?\d+$/.test(v))) return 'NUMERIC';
    if (vals.every((v) => /^(true|false)$/i.test(v))) return 'BOOLEAN';
    if (vals.every((v) => /^\d{4}-\d{2}-\d{2}$/.test(v))) return 'DATE';
    return 'TEXT';
  });
}

const TYPE_MAP = {
  pg: { INTEGER: 'INTEGER', NUMERIC: 'NUMERIC', BOOLEAN: 'BOOLEAN', DATE: 'DATE', TEXT: 'TEXT' },
  mysql: { INTEGER: 'INT', NUMERIC: 'DECIMAL(12,2)', BOOLEAN: 'TINYINT(1)', DATE: 'DATE', TEXT: 'TEXT' },
  sqlite: { INTEGER: 'INTEGER', NUMERIC: 'REAL', BOOLEAN: 'INTEGER', DATE: 'TEXT', TEXT: 'TEXT' },
};

function ident(name, dialect) {
  return dialect === 'mysql' ? '`' + name.replace(/`/g, '``') + '`' : '"' + name.replace(/"/g, '""') + '"';
}

function literal(value, type, dialect) {
  const v = value == null ? '' : String(value);
  if (v === '') return 'NULL';
  if (type === 'INTEGER' || type === 'NUMERIC') return v.replace(/[^0-9.+-]/g, '') || 'NULL';
  if (type === 'BOOLEAN') return dialect === 'mysql' ? (/^true$/i.test(v) ? '1' : '0') : (/^true$/i.test(v) ? 'TRUE' : 'FALSE');
  return "'" + v.replace(/'/g, "''") + "'";
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> جدول البيانات</div>
        <div class="field">
          <textarea id="in" rows="8" spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace" placeholder="id,name,email,active&#10;1,محمد,m@example.com,true&#10;2,سارة,s@example.com,false"></textarea>
          <span class="hint">يقبل CSV أو TSV أو أي فاصل واضح، ويتعامل مع القيم المقتبسة والفواصل داخلها.</span>
        </div>
        <div class="actions">
          <button class="btn btn-ghost" id="pick">${icon('upload', 17)} اختيار ملف<input type="file" id="file" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden></button>
          <button class="btn btn-ghost" id="sample">مثال</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="panel-title" style="margin-top:20px"><span class="step">٢</span> الإعدادات</div>
        <div class="row-2">
          <div class="field">
            <label for="table">اسم الجدول</label>
            <input type="text" id="table" dir="ltr" value="data" spellcheck="false" style="font-family:ui-monospace,monospace">
          </div>
          <div class="field">
            <label for="dialect">نوع قاعدة البيانات</label>
            <select id="dialect">
              <option value="pg" selected>PostgreSQL</option>
              <option value="mysql">MySQL / MariaDB</option>
              <option value="sqlite">SQLite</option>
            </select>
          </div>
          <div class="field">
            <label for="batch">عدد الصفوف في كل أمر إدخال</label>
            <select id="batch">
              <option value="1">صف واحد</option>
              <option value="50" selected>٥٠ صفًا</option>
              <option value="200">٢٠٠ صف</option>
            </select>
          </div>
          <div class="field">
            <label>خيارات</label>
            <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:13.5px;color:var(--muted)">
              <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="create" checked> إنشاء الجدول</label>
              <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="header" checked> الصف الأول عناوين</label>
            </div>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} توليد SQL</button>
        </div>
        <div class="err-host"></div>
        <div class="kv" id="stats" style="margin-top:14px"></div>
        <div class="field" style="margin-top:14px">
          <label for="out">أوامر SQL</label>
          <textarea id="out" rows="14" readonly spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ الأوامر</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل ملف sql.</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');

    function run() {
      errHost.replaceChildren();
      const text = input.value;
      if (!text.trim()) { out.value = ''; stats.textContent = ''; toast('ألصق بيانات أولًا.', 'err'); return; }
      try {
        const table = $('#table').value.trim();
        if (!/^[A-Za-z_][A-Za-z0-9_$]*$/.test(table)) throw new Error('اسم الجدول يجب أن يكون بالإنجليزية وبدون مسافات، مثل: users.');
        const dialect = $('#dialect').value;
        const delim = detectDelimiter(text);
        let rows = parseDelimited(text, delim);
        if (!rows.length) throw new Error('لم يُعثر على أي صف في البيانات.');
        let headers;
        if ($('#header').checked) headers = rows.shift().map((h, i) => (h.trim() || 'column_' + (i + 1)));
        else headers = rows[0].map((_, i) => 'column_' + (i + 1));
        if (!rows.length) throw new Error('لا توجد صفوف بيانات بعد العناوين.');
        const width = headers.length;
        rows = rows.map((r) => { const c = r.slice(0, width); while (c.length < width) c.push(''); return c; });
        const types = inferTypes(rows);
        const map = TYPE_MAP[dialect];
        const t = ident(table, dialect);
        const cols = headers.map((h, i) => ident(h, dialect));
        const lines = [];
        if ($('#create').checked) {
          lines.push(`CREATE TABLE ${t} (`);
          headers.forEach((h, i) => {
            lines.push(`  ${ident(h, dialect)} ${map[types[i]]}${i === headers.length - 1 ? '' : ','}`);
          });
          lines.push(');', '');
        }
        const size = Number($('#batch').value) || 1;
        for (let i = 0; i < rows.length; i += size) {
          const chunk = rows.slice(i, i + size);
          const values = chunk.map((r) => '(' + r.map((v, c) => literal(v, types[c], dialect)).join(', ') + ')');
          lines.push(`INSERT INTO ${t} (${cols.join(', ')}) VALUES`);
          lines.push(values.join(',\n') + ';');
          lines.push('');
        }
        out.value = lines.join('\n').trim() + '\n';
        stats.innerHTML = `<span>الصفوف: <b>${fmtInt(rows.length)}</b></span><span>الأعمدة: <b>${fmtInt(width)}</b></span>
          <span>الفاصل: <b>${esc(delim === '\t' ? 'Tab' : delim)}</b></span><span>الأوامر: <b>${fmtInt((out.value.match(/INSERT INTO/g) || []).length)}</b></span>`;
      } catch (err) {
        out.value = ''; stats.textContent = '';
        errHost.replaceChildren(el(`<div class="error">${esc(err.message)}</div>`));
      }
    }

    $('#go').onclick = run;
    $('#sample').onclick = () => {
      input.value = 'id,name,email,active,joined\n1,محمد سعيد,m@example.com,true,2026-01-04\n2,سارة أحمد,s@example.com,false,2026-02-19\n3,"خالد, أبو علي",k@example.com,true,2026-03-01\n';
      run();
    };
    $('#clear').onclick = () => { input.value = ''; out.value = ''; stats.textContent = ''; errHost.replaceChildren(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا توجد أوامر لتنزيلها.', 'err'); return; }
      downloadBlob(new Blob([out.value], { type: 'text/plain;charset=utf-8' }), ($('#table').value || 'data') + '.sql');
    };
    $('#pick').onclick = () => $('#file').click();
    $('#file').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => { input.value = String(r.result); run(); };
      r.onerror = () => toast('تعذّرت قراءة الملف.', 'err');
      r.readAsText(f);
      e.target.value = '';
    };
    ['#table', '#dialect', '#batch', '#create', '#header'].forEach((s) => { $(s).onchange = () => { if (out.value) run(); }; });
    $('#table').oninput = () => { if (out.value) run(); };
  },
};
