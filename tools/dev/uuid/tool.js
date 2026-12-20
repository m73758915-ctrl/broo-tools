import { el, icon, toast, downloadBlob, fmtInt, normalizeDigits } from '/js/core/ui.js';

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

function uuidv4() {
  const b = new Uint8Array(16);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> كم معرّفًا تريد؟</div>
        <div class="row-2">
          <div class="field">
            <label for="count">العدد</label>
            <input type="number" id="count" min="1" max="500" value="5" inputmode="numeric">
          </div>
          <div class="field">
            <label>خيارات</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
              <input type="checkbox" id="upper"> أحرف كبيرة
            </label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
              <input type="checkbox" id="nohyphen"> بدون شرطات
            </label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
              <input type="checkbox" id="braces"> بين قوسين { }
            </label>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('sparkle', 18)} توليد</button>
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ الكل</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل ملف نصي</button>
        </div>
        <div class="field" style="margin-top:18px">
          <label for="out">المعرّفات</label>
          <textarea id="out" rows="12" readonly spellcheck="false" dir="ltr" placeholder="اضغط «توليد»…"></textarea>
        </div>
        <div class="kv" id="stats"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const out = $('#out'), stats = $('#stats');

    function format(id) {
      let s = id;
      if ($('#nohyphen').checked) s = s.replace(/-/g, '');
      if ($('#upper').checked) s = s.toUpperCase();
      if ($('#braces').checked) s = '{' + s + '}';
      return s;
    }

    function generate() {
      let n = parseInt(normalizeDigits($('#count').value), 10);
      if (!Number.isFinite(n) || n < 1) n = 1;
      if (n > 500) n = 500;
      $('#count').value = String(n);
      const list = [];
      for (let i = 0; i < n; i++) list.push(format(uuidv4()));
      out.value = list.join('\n');
      stats.innerHTML = `<span>تم توليد: <b>${fmtInt(n)}</b></span><span>النوع: <b>UUID v4</b></span>`;
    }

    $('#go').onclick = generate;
    $('#count').onkeydown = (e) => { if (e.key === 'Enter') generate(); };
    ['#upper', '#nohyphen', '#braces'].forEach((s) => { $(s).onchange = () => { if (out.value) generate(); }; });
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا توجد معرّفات لتنزيلها.', 'err'); return; }
      downloadBlob(new Blob([out.value + '\n'], { type: 'text/plain;charset=utf-8' }), 'معرفات-uuid.txt');
    };
    generate();
  },
};
