import { el, icon, toast, fmtBytes, fmtInt, downloadBlob } from '/js/core/ui.js';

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

function protect(text, patterns) {
  const store = [];
  let out = text;
  patterns.forEach((re) => {
    out = out.replace(re, (m) => {
      store.push(m);
      return '\u0000' + (store.length - 1) + '\u0000';
    });
  });
  return { out, store };
}
const restore = (text, store) => text.replace(/\u0000(\d+)\u0000/g, (_, i) => store[Number(i)]);

function minifyHtml(src, aggressive) {
  const { out, store } = protect(src, [/<pre[\s\S]*?<\/pre>/gi, /<textarea[\s\S]*?<\/textarea>/gi, /<script[\s\S]*?<\/script>/gi, /<style[\s\S]*?<\/style>/gi]);
  let s = out.replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  if (aggressive) s = s.replace(/>\s+</g, '><');
  s = s.replace(/\s+>/g, '>');
  return restore(s, store);
}

function minifyCss(src) {
  const { out, store } = protect(src, [/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g, /url\([^)]*\)/gi]);
  let s = out.replace(/\/\*[\s\S]*?\*\//g, '');
  s = s.replace(/\s+/g, ' ');
  s = s.replace(/\s*([{}:;,>+~])\s*/g, '$1');
  s = s.replace(/;}/g, '}');
  s = s.trim();
  return restore(s, store);
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> النوع</div>
        <div class="seg" id="mode">
          <button data-mode="html" class="is-active">HTML</button>
          <button data-mode="css">CSS</button>
        </div>
        <div class="field" style="margin-top:18px">
          <label for="in">الكود الأصلي</label>
          <textarea id="in" rows="10" spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace" placeholder="&lt;div class=&quot;box&quot;&gt;&#10;  &lt;p&gt;مرحبا&lt;/p&gt;&#10;&lt;/div&gt;"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('compress', 18)} تصغير</button>
          <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)" id="agg-wrap">
            <input type="checkbox" id="agg"> إزالة المسافات بين الوسوم
          </label>
          <label class="btn btn-ghost" style="cursor:pointer">${icon('upload', 17)} تحميل ملف<input type="file" id="file2" accept=".html,.htm,.css,.txt" hidden></label>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:14px">
          <label for="out">الناتج المصغّر</label>
          <textarea id="out" rows="9" readonly spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace" placeholder="سيظهر الناتج هنا…"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), stats = $('#stats'), errHost = $('.err-host');
    let mode = 'html';

    function run() {
      errHost.replaceChildren();
      const src = input.value;
      if (!src.trim()) { out.value = ''; stats.textContent = ''; return; }
      try {
        out.value = mode === 'html' ? minifyHtml(src, $('#agg').checked) : minifyCss(src);
        const before = new TextEncoder().encode(src).length;
        const after = new TextEncoder().encode(out.value).length;
        const saved = before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;
        stats.innerHTML = `<span>قبل: <b>${fmtBytes(before)}</b></span><span>بعد: <b>${fmtBytes(after)}</b></span><span>التوفير: <b>${fmtInt(saved)}%</b></span>`;
      } catch (err) {
        out.value = '';
        stats.textContent = '';
        errHost.replaceChildren(el('<div class="error">تعذّر التصغير. تأكّد من أن الكود مكتمل.</div>'));
      }
    }

    ws.querySelectorAll('#mode button').forEach((b) => {
      b.onclick = () => {
        mode = b.dataset.mode;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === b));
        $('#agg-wrap').hidden = mode !== 'html';
        run();
      };
    });
    $('#go').onclick = run;
    $('#agg').onchange = run;
    $('#copy').onclick = () => copyText(out.value);
    $('#clear').onclick = () => { input.value = ''; run(); input.focus(); };
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا يوجد ناتج لتنزيله.', 'err'); return; }
      const type = mode === 'html' ? 'text/html' : 'text/css';
      downloadBlob(new Blob([out.value], { type: type + ';charset=utf-8' }), mode === 'html' ? 'مصغر.html' : 'مصغر.css');
    };
    const load = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        input.value = String(r.result);
        if (/\.css$/i.test(f.name)) {
          mode = 'css';
          ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x.dataset.mode === 'css'));
          $('#agg-wrap').hidden = true;
        }
        run();
      };
      r.onerror = () => toast('تعذّرت قراءة الملف.', 'err');
      r.readAsText(f);
      e.target.value = '';
    };
    $('#file2').onchange = load;
  },
};
