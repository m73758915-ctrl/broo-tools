import { el, icon, toast, esc, fmtBytes } from '/js/core/ui.js';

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

/* ---------- MD5 (RFC 1321) ---------- */
const MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const MD5_K = new Uint32Array(64);
for (let i = 0; i < 64; i++) MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;

function md5(bytes) {
  const len = bytes.length;
  const bits = len * 8;
  const total = (((len + 9) + 63) >> 6) << 6;
  const buf = new Uint8Array(total);
  buf.set(bytes);
  buf[len] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(total - 8, bits >>> 0, true);
  view.setUint32(total - 4, Math.floor(bits / 4294967296) >>> 0, true);

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Uint32Array(16);
  const rotl = (x, c) => ((x << c) | (x >>> (32 - c))) >>> 0;

  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = view.getUint32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + MD5_K[i] + M[g]) >>> 0;
      A = D; D = C; C = B;
      B = (B + rotl(F, MD5_S[i])) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, a0, true); ov.setUint32(4, b0, true); ov.setUint32(8, c0, true); ov.setUint32(12, d0, true);
  return Array.from(out).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');

const ALGOS = [
  ['MD5', null],
  ['SHA-1', 'SHA-1'],
  ['SHA-256', 'SHA-256'],
  ['SHA-384', 'SHA-384'],
  ['SHA-512', 'SHA-512'],
];

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> نص أو ملف</div>
        <div class="field">
          <textarea id="in" rows="6" spellcheck="false" dir="auto" placeholder="اكتب النص لحساب بصمته…"></textarea>
          <span class="hint">الحساب يجري في المتصفح بالكامل، ولا يُرسل النص أو الملف إلى أي جهة.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('shield', 18)} احسب البصمات</button>
          <label class="btn btn-ghost" style="cursor:pointer">${icon('upload', 17)} اختيار ملف<input type="file" id="file" hidden></label>
          <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
            <input type="checkbox" id="upper"> أحرف كبيرة
          </label>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="kv" id="src" style="margin-top:14px"></div>
        <div class="out-host" style="margin-top:14px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), errHost = $('.err-host'), srcInfo = $('#src'), outHost = $('.out-host');
    let source = { type: 'text', bytes: new Uint8Array(0), label: '' };

    function show(rows) {
      outHost.replaceChildren();
      const box = el('<div class="panel" style="padding:6px 0"></div>');
      rows.forEach(([name, value]) => {
        const row = el(`
          <div class="frow" style="border:0;background:transparent;padding:10px 14px">
            <span class="f-ico">${icon('shield', 16)}</span>
            <div class="f-main">
              <div class="f-meta"><span>${name}</span></div>
              <div class="f-name" dir="ltr" style="font-family:ui-monospace,monospace;white-space:normal;word-break:break-all">${esc(value)}</div>
            </div>
            <div class="f-actions"><button class="btn btn-ghost btn-sm" type="button">نسخ</button></div>
          </div>`);
        row.querySelector('button').onclick = () => copyText(value);
        box.appendChild(row);
      });
      outHost.appendChild(box);
    }

    async function compute() {
      errHost.replaceChildren();
      const upper = $('#upper').checked;
      const fmt = (s) => (upper ? s.toUpperCase() : s);
      const rows = [];
      const bytes = source.bytes;
      try {
        rows.push(['MD5', fmt(md5(bytes))]);
      } catch (_) { rows.push(['MD5', '—']); }
      if (window.crypto && crypto.subtle) {
        for (const [name, alg] of ALGOS.slice(1)) {
          try {
            const digest = await crypto.subtle.digest(alg, bytes);
            rows.push([name, fmt(hex(digest))]);
          } catch (_) { rows.push([name, 'غير متاح في هذا المتصفح']); }
        }
      } else {
        rows.push(['SHA', 'هذا المتصفح لا يدعم حساب SHA خارج اتصال آمن.']);
      }
      show(rows);
    }

    function setSource(bytes, label) {
      source = { bytes, label };
      srcInfo.innerHTML = `<span>المصدر: <b>${esc(label)}</b></span><span>الحجم: <b>${fmtBytes(bytes.length)}</b></span>`;
    }

    $('#go').onclick = async () => {
      const text = input.value;
      setSource(new TextEncoder().encode(text), text ? 'نص مكتوب' : 'نص فارغ');
      await compute();
    };
    input.addEventListener('input', () => {
      if (!outHost.children.length) return;
      setSource(new TextEncoder().encode(input.value), input.value ? 'نص مكتوب' : 'نص فارغ');
      compute();
    });
    $('#upper').onchange = () => { if (outHost.children.length) compute(); };
    $('#clear').onclick = () => {
      input.value = ''; outHost.replaceChildren(); srcInfo.textContent = ''; errHost.replaceChildren(); input.focus();
    };
    $('#file').onchange = async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const bytes = new Uint8Array(await f.arrayBuffer());
        input.value = '';
        setSource(bytes, f.name);
        await compute();
      } catch (_) {
        errHost.replaceChildren(el('<div class="error">تعذّرت قراءة الملف.</div>'));
      }
      e.target.value = '';
    };
  },
};
