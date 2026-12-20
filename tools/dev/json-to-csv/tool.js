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

const cell = (v, sep) => {
  if (v === null || v === undefined) return '';
  let s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  if (s.includes('"') || s.includes(sep) || /[\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
};

/** صفوف من أي شكل: كائنات، مصفوفات، أو قيم مفردة. */
function toRows(value) {
  let list = value;
  if (!Array.isArray(list)) {
    if (list && typeof list === 'object') {
      const keys = Object.keys(list);
      const arrays = keys.filter((k) => Array.isArray(list[k]));
      if (keys.length === 1 && arrays.length === 1) list = list[arrays[0]];
      else list = [list];
    } else list = [list];
  }
  if (!list.length) throw new Error('المصفوفة فارغة — لا يوجد ما يُحوَّل.');
  const objects = list.filter((r) => r && typeof r === 'object' && !Array.isArray(r));
  if (objects.length === list.length) {
    const keys = [];
    list.forEach((row) => Object.keys(row).forEach((k) => { if (!keys.includes(k)) keys.push(k); }));
    return { header: keys, rows: list.map((row) => keys.map((k) => row[k])) };
  }
  if (list.every((r) => Array.isArray(r))) {
    return { header: null, rows: list };
  }
  return { header: null, rows: list.map((v) => [v]) };
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> ألصق JSON أو حمّل ملفًا</div>
        <div class="field">
          <textarea id="in" rows="9" spellcheck="false" dir="ltr" placeholder='[{"الاسم":"سارة","العمر":22},{"الاسم":"عمر","العمر":25}]'></textarea>
          <span class="hint">مصفوفة كائنات تتحوّل إلى جدول: كل مفتاح عمود. المصفوفات والقيم المتداخلة تُكتب داخل الخلية كنص JSON.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('layers', 18)} تحويل إلى CSV</button>
          <label class="btn btn-ghost" style="cursor:pointer">${icon('upload', 17)} تحميل ملف<input type="file" id="file" accept=".json,.txt,application/json,text/plain" hidden></label>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="row-2" style="margin-top:18px">
          <div class="field">
            <label for="sep">الفاصل بين الأعمدة</label>
            <select id="sep">
              <option value="," selected>فاصلة ( , )</option>
              <option value=";">فاصلة منقوطة ( ; )</option>
              <option value="tab">جدولة (Tab)</option>
            </select>
          </div>
          <div class="field">
            <label>خيارات</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
              <input type="checkbox" id="bom" checked> إضافة BOM ليقرأه Excel بالعربية
            </label>
          </div>
        </div>
        <div class="err-host"></div>
        <div class="field">
          <label for="out">جدول CSV</label>
          <textarea id="out" rows="11" readonly spellcheck="false" dir="ltr" placeholder="ستظهر النتيجة هنا…"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل ملف CSV</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');
    let current = '';

    function build() {
      const raw = input.value;
      if (!raw.trim()) { current = ''; out.value = ''; stats.textContent = ''; errHost.replaceChildren(); return; }
      let value;
      try {
        value = JSON.parse(raw);
      } catch (err) {
        current = ''; out.value = ''; stats.textContent = '';
        errHost.replaceChildren(el(`<div class="error">JSON غير صالح. تأكّد من الفواصل والعلامات، أو استخدم أداة «تنسيق JSON» أولًا للعثور على الخطأ.</div>`));
        return;
      }
      try {
        const sep = $('#sep').value === 'tab' ? '\t' : $('#sep').value;
        const { header, rows } = toRows(value);
        const lines = [];
        if (header) lines.push(header.map((h) => cell(h, sep)).join(sep));
        rows.forEach((r) => lines.push(r.map((v) => cell(v, sep)).join(sep)));
        current = lines.join('\r\n');
        out.value = current;
        errHost.replaceChildren();
        stats.innerHTML = `<span>الصفوف: <b>${fmtInt(rows.length)}</b></span><span>الأعمدة: <b>${fmtInt(header ? header.length : (rows[0] ? rows[0].length : 0))}</b></span><span>الحجم: <b>${fmtInt(current.length)}</b> حرفًا</span>`;
      } catch (err) {
        current = ''; out.value = ''; stats.textContent = '';
        errHost.replaceChildren(el(`<div class="error">${err.message}</div>`));
      }
    }

    $('#go').onclick = build;
    $('#sep').onchange = () => { if (input.value.trim()) build(); };
    $('#clear').onclick = () => { input.value = ''; build(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!current) { toast('لا توجد نتيجة لتنزيلها.', 'err'); return; }
      const bom = $('#bom').checked ? '\uFEFF' : '';
      downloadBlob(new Blob([bom + current], { type: 'text/csv;charset=utf-8' }), 'جدول.csv');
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
