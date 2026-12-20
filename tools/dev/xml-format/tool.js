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

function tokenize(src) {
  const tokens = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    if (src[i] !== '<') {
      const j = src.indexOf('<', i);
      const end = j < 0 ? n : j;
      const text = src.slice(i, end);
      if (text.trim()) tokens.push({ t: 'text', v: text.trim() });
      i = end;
      continue;
    }
    if (src.startsWith('<!--', i)) {
      const j = src.indexOf('-->', i + 4);
      if (j < 0) throw new Error('تعليق غير مغلق.');
      tokens.push({ t: 'comment', v: src.slice(i, j + 3) });
      i = j + 3;
      continue;
    }
    if (src.startsWith('<![CDATA[', i)) {
      const j = src.indexOf(']]>', i + 9);
      if (j < 0) throw new Error('قسم CDATA غير مغلق.');
      tokens.push({ t: 'text', v: src.slice(i, j + 3) });
      i = j + 3;
      continue;
    }
    if (src.startsWith('<?', i)) {
      const j = src.indexOf('?>', i + 2);
      if (j < 0) throw new Error('تعليمة معالجة غير مغلقة.');
      tokens.push({ t: 'decl', v: src.slice(i, j + 2) });
      i = j + 2;
      continue;
    }
    if (src.startsWith('<!', i)) {
      let j = i + 2, depthBracket = 0;
      while (j < n) {
        if (src[j] === '[') depthBracket++;
        else if (src[j] === ']') depthBracket--;
        else if (src[j] === '>' && depthBracket <= 0) { j++; break; }
        j++;
      }
      tokens.push({ t: 'decl', v: src.slice(i, j) });
      i = j;
      continue;
    }
    let j = i + 1, inQ = null;
    while (j < n) {
      const c = src[j];
      if (inQ) { if (c === inQ) inQ = null; }
      else if (c === '"' || c === "'") inQ = c;
      else if (c === '>') { j++; break; }
      j++;
    }
    const raw = src.slice(i, j);
    if (!raw.endsWith('>')) throw new Error('وسم غير مغلق: ' + raw.slice(0, 40));
    const closing = /^<\//.test(raw);
    const self = /\/>$/.test(raw);
    const nameMatch = raw.match(/^<\/?\s*([^\s/>]+)/);
    tokens.push({ t: closing ? 'close' : self ? 'self' : 'open', v: raw, name: nameMatch ? nameMatch[1] : '' });
    i = j;
  }
  return tokens;
}

function validate(src) {
  if (typeof DOMParser === 'undefined') return null;
  const doc = new DOMParser().parseFromString(src, 'application/xml');
  const err = doc.querySelector('parsererror');
  return err ? err.textContent.replace(/\s+/g, ' ').trim() : null;
}

function pretty(src, unit) {
  const tokens = tokenize(src);
  const pad = ' '.repeat(unit);
  const out = [];
  let depth = 0;
  for (let k = 0; k < tokens.length; k++) {
    const tk = tokens[k];
    if (tk.t === 'close') {
      depth = Math.max(0, depth - 1);
      out.push(pad.repeat(depth) + tk.v);
      continue;
    }
    if (tk.t === 'open') {
      const next = tokens[k + 1];
      const after = tokens[k + 2];
      if (next && next.t === 'text' && after && after.t === 'close' && after.name === tk.name) {
        out.push(pad.repeat(depth) + tk.v + next.v + after.v);
        k += 2;
        continue;
      }
      out.push(pad.repeat(depth) + tk.v);
      depth++;
      continue;
    }
    out.push(pad.repeat(depth) + tk.v);
  }
  return out.join('\n');
}

function minify(src) {
  const tokens = tokenize(src);
  return tokens.map((tk) => tk.v).join('');
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> مستند XML</div>
        <div class="field">
          <textarea id="in" rows="9" spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace" placeholder="&lt;?xml version=&quot;1.0&quot;?&gt;&lt;catalog&gt;&lt;book id=&quot;1&quot;&gt;&lt;title&gt;أُفُق&lt;/title&gt;&lt;/book&gt;&lt;/catalog&gt;"></textarea>
          <span class="hint">التحقق والتنسيق يجريان داخل المتصفح؛ لا يُرسل المستند إلى أي خادم.</span>
        </div>
        <div class="actions">
          <button class="btn btn-ghost" id="pick">${icon('upload', 17)} اختيار ملف<input type="file" id="file" accept=".xml,.svg,.xsl,.rss,.atom,text/xml,application/xml,image/svg+xml" hidden></button>
          <button class="btn btn-ghost" id="sample">مثال</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="row-2" style="margin-top:16px">
          <div class="field">
            <label for="indent">المسافة البادئة</label>
            <select id="indent">
              <option value="2" selected>مسافتان</option>
              <option value="4">أربع مسافات</option>
              <option value="tab">جدولة (Tab)</option>
            </select>
          </div>
          <div class="field">
            <label>الوضع</label>
            <div class="seg" id="mode">
              <button data-mode="pretty" class="is-active">تنسيق</button>
              <button data-mode="min">تصغير</button>
            </div>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('code', 18)} تنفيذ</button>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:16px">
          <label for="out">النتيجة</label>
          <textarea id="out" rows="13" readonly spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ النتيجة</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل ملف xml.</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');
    let mode = 'pretty';

    function run() {
      errHost.replaceChildren();
      const text = input.value;
      if (!text.trim()) { out.value = ''; stats.textContent = ''; toast('ألصق مستند XML أولًا.', 'err'); return; }
      const bad = validate(text);
      if (bad) {
        out.value = ''; stats.textContent = '';
        errHost.replaceChildren(el(`<div class="error">المستند ليس XML صالحًا. تحقّق من إغلاق الوسوم والاقتباسات.<div dir="ltr" style="margin-top:8px;font-family:ui-monospace,monospace;font-size:12px;word-break:break-word">${esc(bad.slice(0, 300))}</div></div>`));
        return;
      }
      try {
        const unit = $('#indent').value === 'tab' ? '\t' : Number($('#indent').value);
        const res = mode === 'pretty' ? pretty(text, unit) : minify(text);
        out.value = res;
        stats.innerHTML = `<span>الأسطر: <b>${fmtInt(res.split('\n').length)}</b></span><span>الحجم: <b>${fmtInt(res.length)}</b> حرفًا</span>`;
      } catch (err) {
        out.value = ''; stats.textContent = '';
        errHost.replaceChildren(el(`<div class="error">${esc(err.message)}</div>`));
      }
    }

    ws.querySelectorAll('#mode button').forEach((b) => {
      b.onclick = () => {
        mode = b.dataset.mode;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === b));
        if (out.value) run();
      };
    });
    $('#go').onclick = run;
    $('#sample').onclick = () => {
      input.value = '<?xml version="1.0" encoding="UTF-8"?><catalog><book id="1"><title>أُفُق</title><author>محمد سعيد</author><tags><tag>ويب</tag><tag>أدوات</tag></tags></book><book id="2"><title>إيكوز أوف أفق</title></book></catalog>';
      run();
    };
    $('#clear').onclick = () => { input.value = ''; out.value = ''; stats.textContent = ''; errHost.replaceChildren(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا توجد نتيجة لتنزيلها.', 'err'); return; }
      downloadBlob(new Blob([out.value + '\n'], { type: 'application/xml;charset=utf-8' }), 'مستند.xml');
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
    $('#indent').onchange = () => { if (out.value) run(); };
    input.addEventListener('input', () => { if (out.value) run(); });
  },
};
