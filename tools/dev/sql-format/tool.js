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

const KEYWORDS = new Set(('SELECT FROM WHERE AND OR NOT IN IS NULL LIKE ILIKE BETWEEN EXISTS ORDER BY GROUP HAVING LIMIT OFFSET ' +
  'INSERT INTO VALUES UPDATE SET DELETE JOIN LEFT RIGHT INNER OUTER FULL CROSS ON USING AS DISTINCT UNION ALL INTERSECT EXCEPT ' +
  'CREATE TABLE ALTER DROP INDEX VIEW IF PRIMARY KEY FOREIGN REFERENCES DEFAULT UNIQUE CHECK CONSTRAINT AUTO_INCREMENT AUTOINCREMENT ' +
  'CASE WHEN THEN ELSE END ASC DESC NULLS FIRST LAST WITH RECURSIVE RETURNING TRUNCATE BEGIN COMMIT ROLLBACK TRANSACTION ' +
  'INT INTEGER BIGINT SMALLINT VARCHAR CHAR TEXT BOOLEAN BOOL DATE DATETIME TIMESTAMP FLOAT DOUBLE DECIMAL NUMERIC SERIAL ' +
  'COUNT SUM AVG MIN MAX COALESCE NULLIF CAST CONVERT OVER PARTITION ROWS RANGE PRECEDING FOLLOWING CURRENT ROW ' +
  'GRANT REVOKE EXPLAIN ANALYZE VACUUM').split(/\s+/));

const CLAUSE = new Set(['SELECT', 'FROM', 'WHERE', 'GROUP', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'VALUES', 'SET',
  'INSERT', 'UPDATE', 'DELETE', 'UNION', 'INTERSECT', 'EXCEPT', 'RETURNING', 'CREATE', 'ALTER', 'DROP',
  'TRUNCATE', 'BEGIN', 'COMMIT', 'ROLLBACK', 'GRANT', 'REVOKE', 'EXPLAIN']);

const JOINWORD = new Set(['JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS']);

function tokenize(src) {
  const tokens = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '-' && src[i + 1] === '-') {
      let j = src.indexOf('\n', i);
      if (j < 0) j = n;
      tokens.push({ t: 'comment', v: src.slice(i, j).trimEnd() });
      i = j;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      let j = src.indexOf('*/', i + 2);
      j = j < 0 ? n : j + 2;
      tokens.push({ t: 'comment', v: src.slice(i, j) });
      i = j;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < n) {
        if (src[j] === c) {
          if (src[j + 1] === c) { j += 2; continue; }
          j++;
          break;
        }
        if (src[j] === '\\' && c !== '`') { j += 2; continue; }
        j++;
      }
      tokens.push({ t: 'string', v: src.slice(i, j) });
      i = j;
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i;
      while (j < n && /[0-9a-fA-FxX._]/.test(src[j])) j++;
      tokens.push({ t: 'number', v: src.slice(i, j) });
      i = j;
      continue;
    }
    if (/[A-Za-z_\u0600-\u06FF]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_$\u0600-\u06FF]/.test(src[j])) j++;
      tokens.push({ t: 'word', v: src.slice(i, j) });
      i = j;
      continue;
    }
    tokens.push({ t: 'punct', v: c });
    i++;
  }
  return tokens;
}

const isWord = (tk, upper) => tk && tk.t === 'word' && tk.v.toUpperCase() === upper;

function format(src, opts) {
  const tokens = tokenize(src);
  const out = [];
  let line = '';
  let depth = 0;
  let inSelectList = false;
  const pad = (d) => ' '.repeat(opts.indent * d);

  const flush = () => {
    const t = line.replace(/\s+$/, '');
    if (t.trim()) out.push(t);
    line = '';
  };
  const start = (text, d) => { flush(); line = pad(d) + text; };
  const append = (text) => {
    if (!line.trim()) line = pad(depth) + text;
    else if (/[.(]$/.test(line)) line += text;
    else line += ' ' + text;
  };

  for (let k = 0; k < tokens.length; k++) {
    const tk = tokens[k];
    const prev = tokens[k - 1];
    const upper = tk.t === 'word' ? tk.v.toUpperCase() : '';

    if (tk.t === 'comment') {
      if (line.trim()) flush();
      out.push(pad(depth) + tk.v);
      continue;
    }

    if (upper === 'BY' && prev && (prev.v.toUpperCase() === 'GROUP' || prev.v.toUpperCase() === 'ORDER')) {
      line += ' ' + (opts.upper ? 'BY' : 'by');
      continue;
    }

    if (tk.t === 'word' && KEYWORDS.has(upper)) {
      const word = opts.upper ? upper : tk.v.toLowerCase();
      if (CLAUSE.has(upper) && depth === 0) {
        start(word, depth);
        if (upper === 'SELECT') { inSelectList = true; if (opts.columnPerLine) flush(); }
        else inSelectList = false;
        continue;
      }
      if (JOINWORD.has(upper)) {
        if (upper === 'JOIN' || upper === 'OUTER' || upper === 'CROSS') append(word);
        else start(word, depth);
        continue;
      }
      if ((upper === 'AND' || upper === 'OR') && depth === 0) {
        start(word, 1);
        continue;
      }
      append(word);
      continue;
    }

    if (tk.v === '(') {
      line += '(';
      const next = tokens[k + 1];
      depth++;
      if (next && isWord(next, 'SELECT')) flush();
      continue;
    }
    if (tk.v === ')') {
      depth = Math.max(0, depth - 1);
      if (line.trim()) line = line.replace(/\s+$/, '') + ')';
      else line = pad(depth) + ')';
      continue;
    }
    if (tk.v === ',') {
      line += ',';
      if (opts.columnPerLine && inSelectList && depth === 0) flush();
      else line += ' ';
      continue;
    }
    if (tk.v === ';') {
      line += ';';
      flush();
      continue;
    }
    if (tk.v === '.') {
      line = line.replace(/\s+$/, '') + '.';
      continue;
    }
    append(tk.v);
  }
  flush();
  return out.join('\n');
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> استعلام SQL</div>
        <div class="field">
          <textarea id="in" rows="9" spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace" placeholder="select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = 1 and u.city = 'غزة' group by u.id, u.name order by orders desc limit 20;"></textarea>
          <span class="hint">التنسيق يغيّر المسافات فقط، ولا يمسّ قيم النصوص ولا بنية الاستعلام.</span>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="indent">المسافة البادئة</label>
            <select id="indent">
              <option value="2" selected>مسافتان</option>
              <option value="4">أربع مسافات</option>
            </select>
          </div>
          <div class="field">
            <label>خيارات</label>
            <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:13.5px;color:var(--muted)">
              <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="upper" checked> كلمات مفتاحية كبيرة</label>
              <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="col" checked> عمود في كل سطر</label>
            </div>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} تنسيق</button>
          <button class="btn btn-ghost" id="sample">مثال</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:16px">
          <label for="out">النتيجة</label>
          <textarea id="out" rows="14" readonly spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ النتيجة</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل ملف sql.</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');

    function run() {
      errHost.replaceChildren();
      if (!input.value.trim()) { out.value = ''; stats.textContent = ''; toast('اكتب استعلامًا أولًا.', 'err'); return; }
      try {
        const res = format(input.value, {
          indent: Number($('#indent').value),
          upper: $('#upper').checked,
          columnPerLine: $('#col').checked,
        });
        out.value = res;
        stats.innerHTML = `<span>الأسطر: <b>${fmtInt(res.split('\n').length)}</b></span><span>الحجم: <b>${fmtInt(res.length)}</b> حرفًا</span>`;
      } catch (err) {
        out.value = ''; stats.textContent = '';
        errHost.replaceChildren(el(`<div class="error">تعذّر التنسيق: ${esc(err.message)}</div>`));
      }
    }

    const sample = "select u.id, u.name, count(o.id) as orders, sum(o.total) as spent from users u left join orders o on o.user_id = u.id where u.active = 1 and u.city = 'غزة' and u.created_at > '2026-01-01' group by u.id, u.name having count(o.id) > 2 order by spent desc limit 20;";

    $('#go').onclick = run;
    $('#sample').onclick = () => { input.value = sample; run(); };
    $('#clear').onclick = () => { input.value = ''; out.value = ''; stats.textContent = ''; errHost.replaceChildren(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا توجد نتيجة لتنزيلها.', 'err'); return; }
      downloadBlob(new Blob([out.value + '\n'], { type: 'text/plain;charset=utf-8' }), 'استعلام.sql');
    };
    ['#indent', '#upper', '#col'].forEach((s) => { $(s).onchange = () => { if (out.value) run(); }; });
    input.addEventListener('input', () => { if (out.value) run(); });
  },
};
