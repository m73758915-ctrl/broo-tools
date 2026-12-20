import { el, icon, toast, downloadBlob, fmtInt } from '/js/core/ui.js';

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

/* ---------------- JSON ←→ YAML ---------------- */

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const NEEDS_QUOTE = (s) =>
  s === '' || /^\s|\s$/.test(s) ||
  /^(true|false|null|yes|no|on|off|~)$/i.test(s) ||
  /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s) ||
  /^0[xob]/i.test(s) ||
  /^[-?:,\[\]{}#&*!|>'"%@`]/.test(s) ||
  /: |: $|\s#/.test(s) || /[\n\r\t]/.test(s);

const yamlKey = (k) => {
  const s = String(k);
  return NEEDS_QUOTE(s) || /\s/.test(s) ? JSON.stringify(s) : s;
};

function yamlScalar(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'null';
  const s = String(v);
  return NEEDS_QUOTE(s) ? JSON.stringify(s) : s;
}

function yamlLines(value, unit, level) {
  const pad = ' '.repeat(unit * level);
  if (Array.isArray(value)) {
    if (!value.length) return [pad + '[]'];
    const out = [];
    for (const item of value) {
      if (item !== null && typeof item === 'object') {
        const inner = yamlLines(item, unit, level + 1);
        const first = inner[0].slice(pad.length + unit);
        if (inner.length === 1 && (first === '[]' || first === '{}')) out.push(pad + '- ' + first);
        else { out.push(pad + '- ' + first); for (let i = 1; i < inner.length; i++) out.push(inner[i]); }
      } else {
        out.push(pad + '- ' + yamlScalar(item));
      }
    }
    return out;
  }
  if (isObj(value)) {
    const ks = Object.keys(value);
    if (!ks.length) return [pad + '{}'];
    const out = [];
    for (const k of ks) {
      const v = value[k];
      if (v !== null && typeof v === 'object') {
        const inner = yamlLines(v, unit, level + 1);
        const t = inner[0].trim();
        if (inner.length === 1 && (t === '[]' || t === '{}')) out.push(pad + yamlKey(k) + ': ' + t);
        else { out.push(pad + yamlKey(k) + ':'); for (const l of inner) out.push(l); }
      } else {
        out.push(pad + yamlKey(k) + ': ' + yamlScalar(v));
      }
    }
    return out;
  }
  return [pad + yamlScalar(value)];
}

function toYaml(value, unit) {
  const lines = yamlLines(value, unit, 0);
  return lines.join('\n') + '\n';
}

/* --- قراءة YAML (مجموعة فرعية عملية: خرائط، قوائم، تداخل، تدفق، نصوص مقتبسة) --- */

function unquote(raw) {
  const s = raw.trim();
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    try { return JSON.parse(s); } catch (_) { return s.slice(1, -1); }
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  return s;
}

function plainValue(s) {
  const t = s.trim();
  if (!t) return null;
  if (/^(null|~)$/i.test(t)) return null;
  if (/^true$/i.test(t)) return true;
  if (/^false$/i.test(t)) return false;
  if (/^[-+]?\d+$/.test(t)) return Number(t);
  if (/^[-+]?(\d+\.\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return Number(t);
  if (/^0x[0-9a-f]+$/i.test(t)) return parseInt(t.slice(2), 16);
  return t;
}

function readQuoted(text, i) {
  const q = text[i];
  let j = i + 1;
  if (q === '"') {
    while (j < text.length) {
      if (text[j] === '\\') { j += 2; continue; }
      if (text[j] === '"') {
        const raw = text.slice(i, j + 1);
        let v;
        try { v = JSON.parse(raw); } catch (_) { v = raw.slice(1, -1); }
        return [v, j + 1];
      }
      j++;
    }
    throw new Error('علامة تنصيص غير مغلقة.');
  }
  while (j < text.length) {
    if (text[j] === "'") {
      if (text[j + 1] === "'") { j += 2; continue; }
      return [text.slice(i + 1, j).replace(/''/g, "'"), j + 1];
    }
    j++;
  }
  throw new Error('علامة تنصيص مفردة غير مغلقة.');
}

function parseFlow(text, start) {
  let i = start;
  const ws = () => { while (i < text.length && /\s/.test(text[i])) i++; };
  ws();
  const c = text[i];
  if (c === '{') {
    i++; const obj = {}; ws();
    if (text[i] === '}') return [obj, i + 1];
    for (;;) {
      ws();
      let key;
      if (text[i] === '"' || text[i] === "'") { const r = readQuoted(text, i); key = r[0]; i = r[1]; }
      else {
        let j = i;
        while (j < text.length && !/[:,}\]{}]/.test(text[j])) j++;
        key = text.slice(i, j).trim(); i = j;
      }
      ws();
      if (text[i] !== ':') throw new Error('مطلوب نقطتان بعد المفتاح داخل الأقواس المعقوفة.');
      i++;
      const r = parseFlow(text, i);
      obj[key] = r[0]; i = r[1];
      ws();
      if (text[i] === ',') { i++; continue; }
      if (text[i] === '}') return [obj, i + 1];
      throw new Error('قوس معقوف غير مغلق في القيمة المتدفقة.');
    }
  }
  if (c === '[') {
    i++; const arr = []; ws();
    if (text[i] === ']') return [arr, i + 1];
    for (;;) {
      const r = parseFlow(text, i);
      arr.push(r[0]); i = r[1];
      ws();
      if (text[i] === ',') { i++; continue; }
      if (text[i] === ']') return [arr, i + 1];
      throw new Error('قوس مربع غير مغلق في القيمة المتدفقة.');
    }
  }
  if (c === '"' || c === "'") return readQuoted(text, i);
  let j = i;
  while (j < text.length && !/[,\[\]{}]/.test(text[j])) j++;
  return [plainValue(text.slice(i, j)), j];
}

function splitKey(t) {
  let q = null, depth = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '\\' && q === '"') { i++; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') depth--;
    else if (c === ':' && depth === 0 && (i === t.length - 1 || /\s/.test(t[i + 1]))) {
      let key = t.slice(0, i).trim();
      if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) key = unquote(key);
      return { key, value: t.slice(i + 1).trim() };
    }
  }
  return null;
}

function stripComment(line) {
  let q = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '\\' && q === '"') { i++; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i);
  }
  return line;
}

function valueOf(s) {
  const t = s.trim();
  if (!t) return null;
  if (t[0] === '[' || t[0] === '{') {
    const r = parseFlow(t, 0);
    if (String(r[1]).length >= 0 && t.slice(r[1]).trim()) throw new Error('نص زائد بعد القيمة: ' + t.slice(r[1]).trim());
    return r[0];
  }
  if (t[0] === '"' || t[0] === "'") return readQuoted(t, 0)[0];
  return plainValue(t);
}

function parseYaml(src) {
  const raw = String(src).replace(/\r\n?/g, '\n').replace(/\t/g, '  ');
  const lines = [];
  for (const l of raw.split('\n')) {
    const clean = stripComment(l);
    if (!clean.trim()) continue;
    if (/^\s*(---|\.\.\.)\s*$/.test(clean)) continue;
    lines.push({ indent: clean.match(/^\s*/)[0].length, text: clean.trim() });
  }
  if (!lines.length) return null;
  let pos = 0;

  function parseBlock(indent) {
    const first = lines[pos];
    if (/^-(\s|$)/.test(first.text)) return parseSeq(indent);
    return parseMap(indent);
  }

  function parseSeq(indent) {
    const arr = [];
    while (pos < lines.length && lines[pos].indent === indent && /^-(\s|$)/.test(lines[pos].text)) {
      const rest = lines[pos].text.slice(1).trim();
      if (!rest) {
        pos++;
        if (pos < lines.length && lines[pos].indent > indent) arr.push(parseBlock(lines[pos].indent));
        else arr.push(null);
        continue;
      }
      if (splitKey(rest)) {
        lines[pos] = { indent: indent + 2, text: rest };
        arr.push(parseMap(indent + 2));
      } else {
        arr.push(valueOf(rest));
        pos++;
      }
    }
    return arr;
  }

  function parseMap(indent) {
    const obj = {};
    while (pos < lines.length && lines[pos].indent === indent && !/^-(\s|$)/.test(lines[pos].text)) {
      const t = lines[pos].text;
      const kv = splitKey(t);
      if (!kv) throw new Error('السطر «' + t + '» ليس بصيغة «مفتاح: قيمة».');
      pos++;
      if (kv.value === '') {
        if (pos < lines.length && lines[pos].indent > indent) obj[kv.key] = parseBlock(lines[pos].indent);
        else obj[kv.key] = null;
      } else if (/^[|>][-+]?$/.test(kv.value)) {
        const fold = kv.value[0] === '>';
        const buf = [];
        while (pos < lines.length && lines[pos].indent > indent) { buf.push(lines[pos].text); pos++; }
        obj[kv.key] = fold ? buf.join(' ') : buf.join('\n');
      } else {
        obj[kv.key] = valueOf(kv.value);
      }
    }
    return obj;
  }

  const value = parseBlock(lines[0].indent);
  if (pos < lines.length) throw new Error('تعذّر فهم السطر: ' + lines[pos].text);
  return value;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الاتجاه</div>
        <div class="seg" id="dir">
          <button data-dir="j2y" class="is-active">JSON ← YAML</button>
          <button data-dir="y2j">YAML ← JSON</button>
        </div>
        <div class="row-2" style="margin-top:18px">
          <div class="field">
            <label for="unit">المسافة البادئة في YAML</label>
            <select id="unit">
              <option value="2" selected>مسافتان</option>
              <option value="4">أربع مسافات</option>
            </select>
          </div>
          <div class="field">
            <label for="sort">ترتيب المفاتيح</label>
            <select id="sort">
              <option value="keep" selected>كما هي</option>
              <option value="asc">أبجديًا</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="in" id="in-label">JSON</label>
          <textarea id="in" rows="10" spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace" placeholder='{"الاسم":"محمد","العمر":19,"المهارات":["HTML","CSS"],"مشاريع":[{"الاسم":"أفق","سنة":2026}]}'></textarea>
          <span class="hint">كل التحويل يجري داخل المتصفح، ولا يُرسل النص إلى أي مكان.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('layers', 18)} تحويل</button>
          <button class="btn btn-ghost" id="sample">مثال</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:16px">
          <label for="out" id="out-label">YAML</label>
          <textarea id="out" rows="12" readonly spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ النتيجة</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل الملف</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');
    let dir = 'j2y';

    const sample = {
      j2y: '{\n  "الاسم": "محمد",\n  "العمر": 19,\n  "نشط": true,\n  "المهارات": ["HTML", "CSS", "JavaScript"],\n  "مشاريع": [\n    { "الاسم": "أُفُق", "سنة": 2026, "رابط": "https://example.com" }\n  ],\n  "ملاحظات": null\n}',
      y2j: 'الاسم: محمد\nالعمر: 19\nنشط: true\nالمهارات:\n  - HTML\n  - CSS\n  - JavaScript\nمشاريع:\n  - الاسم: أُفُق\n    سنة: 2026\n    رابط: https://example.com\nملاحظات: null\n',
    };

    function sortDeep(v) {
      if (Array.isArray(v)) return v.map(sortDeep);
      if (isObj(v)) {
        const o = {};
        Object.keys(v).sort((a, b) => a.localeCompare(b, 'ar')).forEach((k) => { o[k] = sortDeep(v[k]); });
        return o;
      }
      return v;
    }

    function setDir(next) {
      dir = next;
      ws.querySelectorAll('#dir button').forEach((b) => b.classList.toggle('is-active', b.dataset.dir === next));
      $('#in-label').textContent = next === 'j2y' ? 'JSON' : 'YAML';
      $('#out-label').textContent = next === 'j2y' ? 'YAML' : 'JSON';
      input.placeholder = next === 'j2y' ? sample.j2y : sample.y2j;
      input.value = '';
      out.value = '';
      stats.textContent = '';
      errHost.replaceChildren();
    }

    function run() {
      errHost.replaceChildren();
      const text = input.value;
      if (!text.trim()) { out.value = ''; stats.textContent = ''; toast('ألصق النص أولًا.', 'err'); return; }
      try {
        let result;
        if (dir === 'j2y') {
          let value = JSON.parse(text);
          if ($('#sort').value === 'asc') value = sortDeep(value);
          result = toYaml(value, Number($('#unit').value));
          out.value = result;
          stats.innerHTML = `<span>الأسطر: <b>${fmtInt(result.split('\n').length - 1)}</b></span><span>الحجم: <b>${fmtInt(result.length)}</b> حرفًا</span>`;
        } else {
          const value = parseYaml(text);
          if ($('#sort').value === 'asc') {
            const sorted = sortDeep(value);
            result = JSON.stringify(sorted, null, 2);
          } else {
            result = JSON.stringify(value, null, 2);
          }
          out.value = result;
          const keys = (result.match(/":/g) || []).length;
          stats.innerHTML = `<span>الحجم: <b>${fmtInt(result.length)}</b> حرفًا</span><span>المفاتيح: <b>${fmtInt(keys)}</b></span>`;
        }
      } catch (err) {
        out.value = '';
        stats.textContent = '';
        const msg = dir === 'j2y' ? 'JSON غير صالح: ' + err.message : 'YAML غير صالح: ' + err.message;
        errHost.replaceChildren(el(`<div class="error">${msg}</div>`));
      }
    }

    ws.querySelectorAll('#dir button').forEach((b) => { b.onclick = () => setDir(b.dataset.dir); });
    $('#go').onclick = run;
    $('#sample').onclick = () => { input.value = sample[dir]; run(); };
    $('#clear').onclick = () => { input.value = ''; out.value = ''; stats.textContent = ''; errHost.replaceChildren(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا توجد نتيجة لتنزيلها.', 'err'); return; }
      const yaml = dir === 'j2y';
      downloadBlob(new Blob([out.value], { type: yaml ? 'text/yaml;charset=utf-8' : 'application/json;charset=utf-8' }), yaml ? 'بيانات.yaml' : 'بيانات.json');
    };
    $('#unit').onchange = () => { if (dir === 'j2y' && out.value) run(); };
    $('#sort').onchange = () => { if (out.value) run(); };
    input.addEventListener('input', () => { if (out.value) run(); });
    setDir('j2y');
  },
};
