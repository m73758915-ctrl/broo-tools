import { el, icon, toast, esc, fmtInt, fmtBytes } from '/js/core/ui.js';
import { encodeText, ECC, VERSIONS_MAX_BYTES } from './qr.js';

const QUIET = 4;

function toCanvas(matrix, scale = 8) {
  const size = matrix.length;
  const total = (size + QUIET * 2) * scale;
  const canvas = document.createElement('canvas');
  canvas.width = total;
  canvas.height = total;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, total, total);
  ctx.fillStyle = '#000000';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (matrix[y][x]) ctx.fillRect((x + QUIET) * scale, (y + QUIET) * scale, scale, scale);
    }
  }
  return canvas;
}

function toSvg(matrix, scale = 8) {
  const size = matrix.length;
  const total = (size + QUIET * 2) * scale;
  let path = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (matrix[y][x]) path += `M${(x + QUIET) * scale} ${(y + QUIET) * scale}h${scale}v${scale}h-${scale}z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${total}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${path}" fill="#000000"/></svg>`;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> النص أو الرابط</div>
        <div class="field">
          <textarea id="in" rows="4" spellcheck="false" dir="auto" placeholder="https://example.com أو أي نص…"></textarea>
          <span class="hint">يدعم العربية والإيموجي (ترميز UTF-8). الرمز يُبنى داخل الصفحة ولا يُرسل النص لأي خدمة.</span>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="ecc">مستوى تصحيح الأخطاء</label>
            <select id="ecc">
              <option value="L">منخفض (L) — أصغر رمز</option>
              <option value="M" selected>متوسط (M) — متوازن</option>
              <option value="Q">مرتفع (Q)</option>
              <option value="H">أقصى (H) — يتحمّل التلف</option>
            </select>
          </div>
          <div class="field">
            <label for="scale">دقة الصورة</label>
            <select id="scale">
              <option value="6">600 بكسل تقريبًا</option>
              <option value="8" selected>800 بكسل تقريبًا</option>
              <option value="12">1200 بكسل تقريبًا</option>
            </select>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('layers', 18)} توليد الرمز</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="out-host" style="margin-top:16px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), outHost = $('.out-host'), errHost = $('.err-host');
    let current = null;

    function run() {
      errHost.replaceChildren();
      outHost.replaceChildren();
      current = null;
      const text = input.value;
      if (!text.trim()) return;
      const ecl = $('#ecc').value;
      let result;
      try {
        result = encodeText(text, ecl);
      } catch (err) {
        if (err && err.message === 'TOO_LONG') {
          errHost.replaceChildren(el(`<div class="error">النص أطول من سعة رمز QR عند مستوى التصحيح المختار (الحد الأقصى ${fmtInt(err.maxBytes || VERSIONS_MAX_BYTES(ecl))} بايت). اختصر النص أو اخفض مستوى التصحيح.</div>`));
        } else {
          errHost.replaceChildren(el('<div class="error">تعذّر بناء الرمز. جرّب نصًا أقصر.</div>'));
        }
        return;
      }
      current = result;
      const scale = Number($('#scale').value) || 8;
      const canvas = toCanvas(result.modules, scale);
      const box = el(`
        <div>
          <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start">
            <div class="qr-host" style="background:#fff;padding:10px;border-radius:14px;box-shadow:0 18px 44px -22px rgba(0,0,0,.9)"></div>
            <div style="flex:1;min-width:200px">
              <div class="kv" style="flex-direction:column;gap:10px;align-items:flex-start">
                <span>الإصدار: <b>${fmtInt(result.version)}</b></span>
                <span>الأبعاد: <b>${fmtInt(result.size)} × ${fmtInt(result.size)}</b> وحدة</span>
                <span>تصحيح الأخطاء: <b>${esc(ECC[result.ecl].label)} (${result.ecl})</b></span>
                <span>حجم النص: <b>${fmtBytes(new TextEncoder().encode(text).length)}</b></span>
                <span>نمط التغطية: <b>${fmtInt(result.mask)}</b></span>
              </div>
              <div class="actions" style="margin-top:16px">
                <button class="btn btn-primary" id="dl-png">${icon('download', 18)} تنزيل PNG</button>
                <button class="btn btn-ghost" id="dl-svg">${icon('download', 17)} تنزيل SVG</button>
              </div>
            </div>
          </div>
          <div class="notice" style="margin-top:14px">جرّب مسح الرمز بكاميرا الهاتف قبل الطباعة. اترك الهامش الأبيض حول الرمز كما هو ليبقى قابلًا للقراءة.</div>
        </div>`);
      const canvasHost = box.querySelector('.qr-host');
      canvas.style.width = '100%';
      canvas.style.maxWidth = '300px';
      canvas.style.height = 'auto';
      canvas.style.display = 'block';
      canvas.style.imageRendering = 'pixelated';
      canvasHost.appendChild(canvas);
      outHost.appendChild(box);

      box.querySelector('#dl-png').onclick = () => {
        canvas.toBlob((blob) => {
          if (!blob) { toast('تعذّر تجهيز الصورة.', 'err'); return; }
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'رمز-qr.png';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        }, 'image/png');
      };
      box.querySelector('#dl-svg').onclick = () => {
        const svg = toSvg(result.modules, scale);
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'رمز-qr.svg';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      };
    }

    $('#go').onclick = run;
    $('#ecc').onchange = () => { if (input.value.trim()) run(); };
    $('#scale').onchange = () => { if (input.value.trim()) run(); };
    $('#clear').onclick = () => { input.value = ''; run(); input.focus(); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(); });
    input.value = 'https://adawat-broo.vercel.app';
    run();
  },
};
