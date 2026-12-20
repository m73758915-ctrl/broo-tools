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

/** قارئ CSV كامل: علامات تنصيص، "" مهروبة، أسطر داخل الخلايا. */
function parseCsv(text, sep) {
  const rows = [];
  let row = [], field = '', quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
      continue;
    }
    if (c === '"') { quoted = true; continue; }
    if (c === sep) { row.push(field); field = ''; continue; }
    if (c === '\r') { if (s[i + 1] === '\n') i++; rows.push([...row, field]); row = []; field = ''; continue; }
    if (c === '\n') { rows.push([...row, field]); row = []; field = ''; continue; }
    field += c;
  }
  if (field !== '' || row.length) rows.push([...row, field]);
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
}

function guessSep(text) {
  const line = text.split(/\r?\n/).find((l) => l.trim()) || '';
  const counts = { ',': 0, ';': 0, '\t': 0, '|': 0 };
  let quoted = false;
  for (const c of line) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && c in counts) counts[c]++;
  }
  let best = ',', n = -1;
  Object.entries(counts).forEach(([k, v]) => { if (v > n) { best = k; n = v; } });
  return n > 0 ? best : ',';
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> ألصق جدول CSV أو حمّل ملفًا</div>
        <div class="field">
          <textarea id="in" rows="9" spellcheck="false" dir="ltr" placeholder="الاسم,العمر&#10;سارة,22&#10;عمر,25"></textarea>
          <span class="hint">يفهم علامات التنصيص والأسطر داخل الخلايا. الفاصل يُكتشف تلقائيًا ويمكنك تغييره.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} تحويل إلى JSON</button>
          <label class="btn btn-ghost" style="cursor:pointer">${icon('upload', 17)} تحميل ملف<input type="file" id="file" accept=".csv,.txt,text/csv,text/plain" hidden></label>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="row-2" style="margin-top:18px">
          <div class="field">
            <label for="sep">الفاصل</label>
            <select id="sep">
              <option value="auto" selected>كشف تلقائي</option>
              <option value=",">فاصلة ( , )</option>
              <option value=";">فاصلة منقوطة ( ; )</option>
              <option value="tab">جدولة (Tab)</option>
              <option value="|">خط عمودي ( | )</option>
            </select>
          </div>
          <div class="field">
            <label>خيارات</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
              <input type="checkbox" id="header" checked> السطر الأول عناوين أعمدة
            </label>
          </div>
        </div>
        <div class="err-host"></div>
        <div class="field">
          <label for="out">النتيجة</label>
          <textarea id="out" rows="11" readonly spellcheck="false" dir="ltr" placeholder="ستظهر النتيجة هنا…"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل ملف JSON</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');
    let current = '';

    function build() {
      const raw = input.value;
      errHost.replaceChildren();
      if (!raw.trim()) { current = ''; out.value = ''; stats.textContent = ''; return; }
      const sel = $('#sep').value;
      const sep = sel === 'auto' ? guessSep(raw) : (sel === 'tab' ? '\t' : sel);
      const rows = parseCsv(raw, sep);
      if (!rows.length) { current = ''; out.value = ''; stats.textContent = ''; errHost.replaceChildren(el('<div class="error">لا يوجد محتوى في الجدول.</div>')); return; }
      const hasHeader = $('#header').checked;
      let data;
      if (hasHeader) {
        const head = rows[0].map((h, i) => h.trim() || 'column' + (i + 1));
        data = rows.slice(1).map((r) => {
          const o = {};
          head.forEach((h, i) => { o[h] = r[i] === undefined ? null : r[i]; });
          return o;
        });
      } else {
        data = rows.map((r) => r.map((v) => v));
      }
      current = JSON.stringify(data, null, 2);
      out.value = current;
      const cols = Math.max(...rows.map((r) => r.length));
      stats.innerHTML = `<span>الصفوف: <b>${fmtInt(hasHeader ? rows.length - 1 : rows.length)}</b></span><span>الأعمدة: <b>${fmtInt(cols)}</b></span><span>الفاصل: <b>${sep === '\t' ? 'جدولة' : sep}</b></span>`;
    }

    $('#go').onclick = build;
    $('#sep').onchange = () => { if (input.value.trim()) build(); };
    $('#header').onchange = () => { if (input.value.trim()) build(); };
    $('#clear').onclick = () => { input.value = ''; build(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!current) { toast('لا توجد نتيجة لتنزيلها.', 'err'); return; }
      downloadBlob(new Blob([current], { type: 'application/json;charset=utf-8' }), 'جدول.json');
    };
    $('#file').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => { input.value = String(r.result); build(); };
      r.onerror = () => toast('تعذّرت قراءة الملف.', 'err');
      r.readAsText(f);
      e.target.value = '';
    };
  },
};
