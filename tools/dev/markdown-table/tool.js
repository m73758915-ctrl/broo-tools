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
  const line = text.replace(/^\uFEFF/, '').split(/\r?\n/)[0] || '';
  if (line.includes('\t')) return '\t';
  if (line.includes('|')) return '|';
  if ((line.match(/;/g) || []).length > (line.match(/,/g) || []).length) return ';';
  return ',';
}

function parseDelimited(text, delim) {
  const rows = [];
  let row = [], field = '', i = 0, inQ = false;
  const s = text.replace(/^\uFEFF/, '');
  while (i < s.length) {
    const c = s[i];
    if (inQ) {
      if (c === '"') { if (s[i + 1] === '"') { field += '"'; i += 2; continue; } inQ = false; i++; continue; }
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

const ALIGN = { none: '---', right: '---:', center: ':---:', left: ':---' };

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> البيانات</div>
        <div class="field">
          <textarea id="in" rows="8" spellcheck="false" dir="auto" style="font-family:ui-monospace,monospace" placeholder="الاسم,الدور,المستوى&#10;محمد,مطوّر,متقدّم&#10;سارة,مصمّمة,متوسط"></textarea>
          <span class="hint">يقبل CSV أو TSV أو صفوفًا مفصولة بخطوط عمودية. يُكتشف الفاصل تلقائيًا.</span>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="align">محاذاة الأعمدة</label>
            <select id="align">
              <option value="none" selected>افتراضية</option>
              <option value="right">إلى اليمين</option>
              <option value="center">في الوسط</option>
              <option value="left">إلى اليسار</option>
            </select>
          </div>
          <div class="field">
            <label>خيارات</label>
            <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:13.5px;color:var(--muted)">
              <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="header" checked> الصف الأول عناوين</label>
              <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="pad" checked> توسيط الأعمدة بمسافات</label>
            </div>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('text', 18)} توليد الجدول</button>
          <button class="btn btn-ghost" id="sample">مثال</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:16px">
          <label for="out">جدول Markdown</label>
          <textarea id="out" rows="11" readonly spellcheck="false" dir="auto" style="font-family:ui-monospace,monospace"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ الجدول</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل ملف md.</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');

    function run() {
      errHost.replaceChildren();
      if (!input.value.trim()) { out.value = ''; stats.textContent = ''; toast('ألصق بيانات أولًا.', 'err'); return; }
      const delim = detectDelimiter(input.value);
      let rows = parseDelimited(input.value, delim).map((r) => r.map((c) => c.replace(/\r?\n/g, ' ').trim()));
      if (!rows.length) { errHost.replaceChildren(el('<div class="error">لم يُعثر على أي صف.</div>')); return; }
      const width = Math.max(...rows.map((r) => r.length));
      rows = rows.map((r) => { const c = r.slice(0, width); while (c.length < width) c.push(''); return c; });
      let head;
      if ($('#header').checked) head = rows.shift();
      else head = Array.from({ length: width }, (_, i) => 'العمود ' + (i + 1));
      if (!rows.length) rows = [Array.from({ length: width }, () => '')];

      const cell = (s) => String(s).replace(/\|/g, '\\|');
      const aligned = ALIGN[$('#align').value] || '---';
      const pad = $('#pad').checked;
      const widths = Array.from({ length: width }, (_, i) =>
        Math.max(3, cell(head[i]).length, ...rows.map((r) => cell(r[i]).length)));

      const fmtRow = (cells) => '| ' + cells.map((c, i) => {
        const v = cell(c);
        if (!pad) return v;
        if ($('#align').value === 'right') return v.padStart(widths[i]);
        if ($('#align').value === 'left') return v.padEnd(widths[i]);
        const diff = widths[i] - v.length;
        const l = Math.floor(diff / 2);
        return ' '.repeat(l) + v + ' '.repeat(diff - l);
      }).join(' | ') + ' |';

      const lines = [fmtRow(head)];
      lines.push('| ' + widths.map((w) => {
        if (aligned === '---') return '-'.repeat(Math.max(3, w));
        if (aligned === '---:') return '-'.repeat(Math.max(2, w - 1)) + ':';
        if (aligned === ':---:') return ':' + '-'.repeat(Math.max(1, w - 2)) + ':';
        return ':' + '-'.repeat(Math.max(2, w - 1));
      }).join(' | ') + ' |');
      rows.forEach((r) => lines.push(fmtRow(r)));

      out.value = lines.join('\n') + '\n';
      stats.innerHTML = `<span>الصفوف: <b>${fmtInt(rows.length)}</b></span><span>الأعمدة: <b>${fmtInt(width)}</b></span>
        <span>الفاصل: <b>${esc(delim === '\t' ? 'Tab' : delim)}</b></span>`;
    }

    $('#go').onclick = run;
    $('#sample').onclick = () => {
      input.value = 'الاسم,الدور,المستوى\nمحمد سعيد,مطوّر,متقدّم\nسارة أحمد,مصمّمة,متوسط\nخالد,مختبر جودة,مبتدئ\n';
      run();
    };
    $('#clear').onclick = () => { input.value = ''; out.value = ''; stats.textContent = ''; errHost.replaceChildren(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا يوجد جدول لتنزيله.', 'err'); return; }
      downloadBlob(new Blob([out.value], { type: 'text/markdown;charset=utf-8' }), 'جدول.md');
    };
    ['#align', '#header', '#pad'].forEach((s) => { $(s).onchange = () => { if (out.value) run(); }; });
    input.addEventListener('input', () => { if (out.value) run(); });
  },
};
