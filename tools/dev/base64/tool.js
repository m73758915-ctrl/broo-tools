import { el, icon, toast, downloadBlob, fmtBytes, fmtInt } from '/js/core/ui.js';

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

const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: false });

function bytesToB64(bytes) {
  let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin);
}

function b64ToBytes(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const toUrlSafe = (b64) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromUrlSafe = (s) => {
  let t = s.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
  while (t.length % 4) t += '=';
  return t;
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر الاتجاه</div>
        <div class="seg" id="mode">
          <button data-mode="enc" class="is-active">نص ← Base64</button>
          <button data-mode="dec">Base64 ← نص</button>
        </div>
        <div class="field" style="margin-top:18px">
          <label for="in" id="in-label">النص الأصلي</label>
          <textarea id="in" rows="8" spellcheck="false" dir="auto" placeholder="اكتب أو ألصق النص هنا…"></textarea>
        </div>
        <div class="actions">
          <label class="btn btn-ghost" style="cursor:pointer" id="file-wrap">${icon('upload', 17)} ترميز ملف<input type="file" id="file" hidden></label>
          <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
            <input type="checkbox" id="safe"> نسخة آمنة للروابط (بدون + / =)
          </label>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="field">
          <label for="out">النتيجة</label>
          <textarea id="out" rows="8" readonly spellcheck="false" dir="ltr" placeholder="ستظهر النتيجة هنا…"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ النتيجة</button>
          <button class="btn btn-ghost" id="dl-text">${icon('download', 17)} تنزيل النتيجة نصًا</button>
          <button class="btn btn-ghost" id="dl-file" hidden>${icon('download', 17)} تنزيل الملف المفكوك</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');
    let mode = 'enc';
    let decodedBytes = null;
    let sourceName = 'ملف';

    function setMode(next) {
      mode = next;
      ws.querySelectorAll('#mode button').forEach((b) => b.classList.toggle('is-active', b.dataset.mode === mode));
      $('#in-label').textContent = mode === 'enc' ? 'النص الأصلي' : 'نص Base64';
      input.placeholder = mode === 'enc' ? 'اكتب أو ألصق النص هنا…' : 'ألصق نص Base64 هنا…';
      $('#file-wrap').hidden = mode !== 'enc';
      $('#dl-file').hidden = true;
      run();
    }

    function fail(msg) {
      out.value = '';
      decodedBytes = null;
      $('#dl-file').hidden = true;
      stats.textContent = '';
      errHost.replaceChildren(el(`<div class="error">${msg}</div>`));
    }

    function run() {
      errHost.replaceChildren();
      const raw = input.value;
      decodedBytes = null;
      $('#dl-file').hidden = true;
      if (!raw) { out.value = ''; stats.textContent = ''; return; }
      try {
        if (mode === 'enc') {
          const bytes = enc.encode(raw);
          let b64 = bytesToB64(bytes);
          if ($('#safe').checked) b64 = toUrlSafe(b64);
          out.value = b64;
          stats.innerHTML = `<span>طول النص: <b>${fmtInt(raw.length)}</b> حرفًا</span><span>الحجم بالبايت: <b>${fmtBytes(bytes.length)}</b></span><span>طول الناتج: <b>${fmtInt(b64.length)}</b></span>`;
        } else {
          const bytes = b64ToBytes(fromUrlSafe(raw));
          decodedBytes = bytes;
          const text = dec.decode(bytes);
          out.value = text;
          $('#dl-file').hidden = false;
          stats.innerHTML = `<span>الحجم بعد الفك: <b>${fmtBytes(bytes.length)}</b></span>`;
        }
      } catch (err) {
        fail(mode === 'enc' ? 'تعذّر الترميز: النص يحتوي على محارف غير مدعومة.' : 'نص Base64 غير صالح. تأكّد من نسخه كاملًا وبدون رموز غريبة.');
      }
    }

    ws.querySelectorAll('#mode button').forEach((b) => { b.onclick = () => setMode(b.dataset.mode); });
    input.addEventListener('input', run);
    $('#safe').onchange = run;
    $('#clear').onclick = () => { input.value = ''; sourceName = 'ملف'; run(); input.focus(); };
    $('#copy').onclick = () => copyText(out.value);
    $('#dl-text').onclick = () => {
      if (!out.value) { toast('لا توجد نتيجة لتنزيلها.', 'err'); return; }
      downloadBlob(new Blob([out.value], { type: 'text/plain;charset=utf-8' }), mode === 'enc' ? 'نص-base64.txt' : 'نص-مفكوك.txt');
    };
    $('#dl-file').onclick = () => {
      if (!decodedBytes) return;
      const name = sourceName.replace(/\.[^.]+$/, '') + '-مفكوك.bin';
      downloadBlob(new Blob([decodedBytes], { type: 'application/octet-stream' }), name);
    };
    $('#file').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      sourceName = f.name;
      const r = new FileReader();
      r.onload = () => {
        try {
          let b64 = bytesToB64(new Uint8Array(r.result));
          if ($('#safe').checked) b64 = toUrlSafe(b64);
          out.value = b64;
          input.value = '';
          errHost.replaceChildren();
          stats.innerHTML = `<span>الملف: <b>${f.name}</b></span><span>الحجم: <b>${fmtBytes(f.size)}</b></span><span>طول Base64: <b>${fmtInt(b64.length)}</b></span>`;
        } catch (_) { fail('تعذّرت قراءة الملف.'); }
      };
      r.onerror = () => fail('تعذّرت قراءة الملف.');
      r.readAsArrayBuffer(f);
      e.target.value = '';
    };
  },
};
