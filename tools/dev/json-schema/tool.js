import { el, icon, esc, toast, downloadBlob } from '/js/core/ui.js';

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

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function stringFormat(s) {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(s)) return 'date-time';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return 'date';
  if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(s)) return 'email';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s)) return 'uuid';
  if (/^https?:\/\/[^\s]+$/i.test(s)) return 'uri';
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(s)) return 'ipv4';
  if (/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(s)) return 'hostname';
  return '';
}

function merge(a, b) {
  if (!a) return b;
  if (!b) return a;
  const types = new Set([].concat(a.type || [], b.type || []));
  const out = { ...a };
  if (types.size > 1) out.type = Array.from(types);
  if (a.properties || b.properties) {
    const props = { ...(a.properties || {}) };
    Object.entries(b.properties || {}).forEach(([k, v]) => { props[k] = props[k] ? merge(props[k], v) : v; });
    out.properties = props;
    const reqA = a.required || [];
    const reqB = b.required || [];
    const req = reqA.filter((k) => reqB.includes(k));
    if (req.length) out.required = req; else delete out.required;
    out.type = 'object';
  }
  if (a.items || b.items) out.items = merge(a.items, b.items);
  return out;
}

function schemaFor(value, opts) {
  if (value === null) return { type: 'null' };
  const t = typeof value;
  if (t === 'string') {
    const s = { type: 'string' };
    const f = stringFormat(value);
    if (f) s.format = f;
    if (opts.examples) s.examples = [value];
    return s;
  }
  if (t === 'number') return { type: Number.isInteger(value) ? 'integer' : 'number' };
  if (t === 'boolean') return { type: 'boolean' };
  if (Array.isArray(value)) {
    if (!value.length) return { type: 'array', items: {} };
    const items = value.map((v) => schemaFor(v, opts)).reduce((acc, s) => merge(acc, s), null);
    return { type: 'array', items };
  }
  if (isObj(value)) {
    const props = {};
    Object.entries(value).forEach(([k, v]) => { props[k] = schemaFor(v, opts); });
    const s = { type: 'object', properties: props };
    const keys = Object.keys(value);
    if (keys.length) s.required = keys;
    if (opts.noAdditional) s.additionalProperties = false;
    return s;
  }
  return {};
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> نموذج البيانات</div>
        <div class="field">
          <textarea id="in" rows="10" spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace" placeholder='{"id":1,"name":"محمد","email":"m@example.com","tags":["ويب"],"active":true}'></textarea>
          <span class="hint">ألصق نموذج JSON واحدًا، وسيُبنى المخطط من أنواع قيمه.</span>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="title">عنوان المخطط</label>
            <input type="text" id="title" dir="ltr" value="Sample" spellcheck="false">
          </div>
          <div class="field">
            <label for="draft">الإصدار</label>
            <select id="draft">
              <option value="2020-12" selected>Draft 2020-12</option>
              <option value="draft-07">Draft-07</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:18px;flex-wrap:wrap;font-size:13.5px;color:var(--muted)">
            <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="req" checked> كل الحقول مطلوبة</label>
            <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="add"> منع الحقول الإضافية</label>
            <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="ex"> إضافة أمثلة للقيم النصية</label>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('shield', 18)} توليد المخطط</button>
          <button class="btn btn-ghost" id="sample">مثال</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:16px">
          <label for="out">JSON Schema</label>
          <textarea id="out" rows="16" readonly spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ المخطط</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل ملف json.</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host');

    function run() {
      errHost.replaceChildren();
      if (!input.value.trim()) { out.value = ''; toast('ألصق نموذج JSON أولًا.', 'err'); return; }
      let value;
      try { value = JSON.parse(input.value); }
      catch (err) { out.value = ''; errHost.replaceChildren(el(`<div class="error">JSON غير صالح: ${esc(err.message)}</div>`)); return; }

      const schema = schemaFor(value, { examples: $('#ex').checked, noAdditional: $('#add').checked });
      if (!($('#req').checked) && schema.required) delete schema.required;
      const draft = $('#draft').value;
      const root = {
        $schema: draft === 'draft-07' ? 'http://json-schema.org/draft-07/schema#' : 'https://json-schema.org/draft/2020-12/schema',
        title: $('#title').value.trim() || 'Sample',
        ...schema,
      };
      out.value = JSON.stringify(root, null, 2) + '\n';
    }

    $('#go').onclick = run;
    $('#sample').onclick = () => {
      input.value = '{\n  "id": 12,\n  "name": "محمد سعيد",\n  "email": "m@example.com",\n  "joined": "2026-01-04",\n  "active": true,\n  "score": 4.5,\n  "tags": ["ويب", "أدوات"],\n  "profile": { "city": "غزة", "website": "https://example.com" },\n  "orders": [ { "id": 1, "total": 19.5 }, { "id": 2, "total": 4 } ]\n}';
      run();
    };
    $('#clear').onclick = () => { input.value = ''; out.value = ''; errHost.replaceChildren(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا يوجد مخطط لتنزيله.', 'err'); return; }
      downloadBlob(new Blob([out.value], { type: 'application/schema+json;charset=utf-8' }), ($('#title').value || 'schema') + '.json');
    };
    ['#title', '#draft', '#req', '#add', '#ex'].forEach((s) => { $(s).onchange = () => { if (out.value) run(); }; });
    $('#title').oninput = () => { if (out.value) run(); };
    input.addEventListener('input', () => { if (out.value) run(); });
  },
};
