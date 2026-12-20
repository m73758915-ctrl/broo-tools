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

const IDENT = /^[A-Za-z_$][\w$]*$/;
const pascal = (s) => {
  const parts = String(s).replace(/[^A-Za-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  const out = parts.map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  return /^\d/.test(out) ? 'N' + out : out || 'Item';
};

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isPlainObj = (v) => isObj(v);

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> ألصق JSON</div>
        <div class="field">
          <textarea id="in" rows="10" spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace" placeholder='{"الاسم":"محمد","العمر":19,"المشاريع":[{"العنوان":"أُفُق","السنة":2026,"نشط":true}]}'></textarea>
          <span class="hint">ألصق كائنًا أو مصفوفة، وسيُبنى النوع من القيم الموجودة فعلًا. لا يغادر النص جهازك.</span>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="root">اسم النوع الأساسي</label>
            <input type="text" id="root" dir="ltr" value="Root" spellcheck="false">
          </div>
          <div class="field">
            <label for="kind">الصيغة</label>
            <select id="kind">
              <option value="interface" selected>interface</option>
              <option value="type">type</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:18px;flex-wrap:wrap;font-size:13.5px;color:var(--muted)">
            <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="exp" checked> إضافة export</label>
            <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="ro"> حقول للقراءة فقط</label>
            <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="opt"> كل الحقول اختيارية</label>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} توليد الأنواع</button>
          <button class="btn btn-ghost" id="sample">مثال</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:16px">
          <label for="out">الكود الناتج</label>
          <textarea id="out" rows="16" readonly spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ الكود</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل ملف ts.</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host');

    function build(rootValue, rootName, opts) {
      const decls = [];
      const used = new Set([rootName]);

      function uniqueName(base) {
        let name = pascal(base) || 'Item';
        if (!used.has(name)) { used.add(name); return name; }
        let i = 2;
        while (used.has(name + i)) i++;
        used.add(name + i);
        return name + i;
      }

      function mergeObjects(items) {
        const keys = [];
        const seen = new Set();
        items.forEach((it) => Object.keys(it).forEach((k) => { if (!seen.has(k)) { seen.add(k); keys.push(k); } }));
        const rows = keys.map((k) => {
          const present = items.filter((it) => Object.prototype.hasOwnProperty.call(it, k));
          const type = union(present.map((it) => infer(it[k], k)));
          return { key: k, type, required: present.length === items.length };
        });
        return rows;
      }

      function union(types) {
        const flat = [];
        const add = (t) => {
          if (t.includes(' | ') && !t.includes('(')) t.split(' | ').forEach(add);
          else if (!flat.includes(t)) flat.push(t);
        };
        types.forEach(add);
        const withoutNull = flat.filter((t) => t !== 'null');
        if (flat.includes('null')) {
          if (!withoutNull.length) return 'null';
          if (withoutNull.length === 1) return withoutNull[0] + ' | null';
          return '(' + withoutNull.join(' | ') + ') | null';
        }
        return flat.join(' | ') || 'unknown';
      }

      function infer(value, hint) {
        if (value === null) return 'null';
        const t = typeof value;
        if (t === 'string') return 'string';
        if (t === 'number') return 'number';
        if (t === 'boolean') return 'boolean';
        if (Array.isArray(value)) {
          if (!value.length) return 'unknown[]';
          if (value.every(isPlainObj)) {
            const name = uniqueName(hint + 'Item');
            decls.push({ name, rows: mergeObjects(value) });
            return name + '[]';
          }
          const inner = union(value.map((v) => infer(v, hint + 'Item')));
          return /[|]/.test(inner) && !inner.startsWith('(') ? '(' + inner + ')[]' : inner + '[]';
        }
        if (isObj(value)) {
          const name = uniqueName(hint);
          const rows = mergeObjects([value]);
          decls.push({ name, rows });
          return name;
        }
        return 'unknown';
      }

      let rootType;
      if (Array.isArray(rootValue)) {
        if (!rootValue.length) rootType = 'unknown[]';
        else if (rootValue.every(isPlainObj)) {
          const name = uniqueName(rootName + 'Item');
          decls.push({ name, rows: mergeObjects(rootValue) });
          rootType = name + '[]';
        } else {
          const inner = union(rootValue.map((v) => infer(v, rootName + 'Item')));
          rootType = /[|]/.test(inner) && !inner.startsWith('(') ? '(' + inner + ')[]' : inner + '[]';
        }
      } else if (isPlainObj(rootValue)) {
        rootType = rootName;
        const rows = mergeObjects([rootValue]);
        decls.push({ name: rootName, rows });
      } else {
        rootType = infer(rootValue, rootName);
      }

      const indent = '  ';
      const lines = [];
      if (opts.kind === 'interface') {
        decls.forEach((d, idx) => {
          if (idx) lines.push('');
          lines.push(`${opts.exportKw ? 'export ' : ''}interface ${d.name} {`);
          d.rows.forEach((r) => {
            const key = IDENT.test(r.key) ? r.key : JSON.stringify(r.key);
            const optional = opts.allOptional || !r.required ? '?' : '';
            lines.push(`${indent}${opts.readonly ? 'readonly ' : ''}${key}${optional}: ${r.type};`);
          });
          lines.push('}');
        });
        if (!decls.length || decls[0].name !== rootName) {
          if (rootValue === null || typeof rootValue !== 'object') {
            lines.unshift(`${opts.exportKw ? 'export ' : ''}type ${rootName} = ${rootType};`, '');
          }
        }
        if (Array.isArray(rootValue)) {
          lines.unshift(`${opts.exportKw ? 'export ' : ''}type ${rootName} = ${rootType};`, '');
        }
      } else {
        decls.forEach((d, idx) => {
          if (idx) lines.push('');
          lines.push(`${opts.exportKw ? 'export ' : ''}type ${d.name} = {`);
          d.rows.forEach((r) => {
            const key = IDENT.test(r.key) ? r.key : JSON.stringify(r.key);
            const optional = opts.allOptional || !r.required ? '?' : '';
            lines.push(`${indent}${opts.readonly ? 'readonly ' : ''}${key}${optional}: ${r.type};`);
          });
          lines.push('};');
        });
        if (!decls.length || decls[0].name !== rootName) {
          lines.unshift(`${opts.exportKw ? 'export ' : ''}type ${rootName} = ${rootType};`, '');
        }
        if (Array.isArray(rootValue)) {
          lines.unshift(`${opts.exportKw ? 'export ' : ''}type ${rootName} = ${rootType};`, '');
        }
      }
      return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
    }

    function run() {
      errHost.replaceChildren();
      const text = input.value;
      if (!text.trim()) { out.value = ''; toast('ألصق JSON أولًا.', 'err'); return; }
      let value;
      try { value = JSON.parse(text); }
      catch (err) {
        out.value = '';
        errHost.replaceChildren(el(`<div class="error">JSON غير صالح: ${esc(err.message)}</div>`));
        return;
      }
      const name = ($('#root').value || 'Root').trim();
      if (!IDENT.test(name)) {
        out.value = '';
        errHost.replaceChildren(el('<div class="error">اسم النوع يجب أن يكون بالإنجليزية وبدون مسافات، مثل: User.</div>'));
        return;
      }
      try {
        out.value = build(value, name, {
          kind: $('#kind').value,
          exportKw: $('#exp').checked,
          readonly: $('#ro').checked,
          allOptional: $('#opt').checked,
        });
      } catch (err) {
        errHost.replaceChildren(el(`<div class="error">تعذّر التوليد: ${esc(err.message)}</div>`));
      }
    }

    const sample = '{\n  "id": 12,\n  "name": "محمد",\n  "active": true,\n  "tags": ["a", "b"],\n  "profile": {\n    "city": "غزة",\n    "joined": "2026-01-04"\n  },\n  "orders": [\n    { "id": 1, "total": 19.5, "note": null },\n    { "id": 2, "total": 4, "paid": true }\n  ]\n}';

    $('#go').onclick = run;
    $('#sample').onclick = () => { input.value = sample; run(); };
    $('#clear').onclick = () => { input.value = ''; out.value = ''; errHost.replaceChildren(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا يوجد كود لتنزيله.', 'err'); return; }
      downloadBlob(new Blob([out.value], { type: 'text/typescript;charset=utf-8' }), ($('#root').value || 'types') + '.ts');
    };
    input.addEventListener('input', () => { if (out.value) run(); });
    ['#kind', '#exp', '#ro', '#opt'].forEach((s) => { $(s).onchange = () => { if (out.value) run(); }; });
    $('#root').oninput = () => { if (out.value) run(); };
  },
};
