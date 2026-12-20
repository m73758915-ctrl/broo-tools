import { el, icon, fmtBytes, downloadBlob, toast, errorBox } from '/js/core/ui.js';
import { dropZone } from '/js/core/files.js';
import { loadZip, humanError } from '/js/core/libs.js';

/** يضيف كل العناصر الجذرية من نص HTML إلى الحاوية (el() يعيد العنصر الأول فقط). */
function addAll(host, html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  host.append(...t.content.children);
}


const ACCEPT = '.png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml';
const SIZES = [16, 32, 48, 64, 180, 192, 512];

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تعذّر فتح الصورة — تأكد أنها صورة صالحة.')); };
    img.src = url;
  });
}
function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('تعذّر إنشاء الأيقونة.'))), type, quality);
  });
}

export default {
  mount(ws) {
    addAll(ws, `
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر صورة الشعار</div>
        <div class="drop-host"></div>
        <div class="hint" style="color:#7d8f8a;font-size:12.5px;margin-top:10px">يفضّل صورة مربّعة وواضحة. إن لم تكن مربّعة نقصّها من الوسط.</div>
      </section>
      <section class="panel opts" hidden>
        <div class="panel-title"><span class="step">٢</span> خيارات</div>
        <div class="field">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="sq" checked style="width:18px;height:18px;accent-color:#35e6c4">
            <span>قصّ مربّع من وسط الصورة</span>
          </label>
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="pad" style="width:18px;height:18px;accent-color:#35e6c4">
            <span>إضافة هامش شفاف حول الشعار</span>
          </label>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('sparkle', 18)} توليد الأيقونات</button>
          <button class="btn btn-ghost" id="clear">اختيار صورة أخرى</button>
        </div>
        <div class="out-host"></div>
      </section>`);

    const opts = ws.querySelector('.opts');
    const outHost = ws.querySelector('.out-host');
    let current = null;

    const drop = dropZone({ accept: ACCEPT, title: 'اسحب صورة الشعار هنا أو اضغط للاختيار', hint: 'PNG أو SVG أو WebP — كلما كانت أوضح كان أفضل' });
    ws.querySelector('.drop-host').appendChild(drop);

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) { toast(`«${f.name}» ليس صورة.`, 'err'); return; }
      try {
        if (current) URL.revokeObjectURL(current.url);
        const { img, url } = await loadImage(f);
        current = { file: f, img, url };
        opts.hidden = false;
        outHost.replaceChildren();
      } catch (err) { toast(err.message, 'err'); }
    });

    ws.querySelector('#clear').onclick = () => {
      if (current) URL.revokeObjectURL(current.url);
      current = null;
      opts.hidden = true;
      outHost.replaceChildren();
    };

    ws.querySelector('#go').onclick = async () => {
      if (!current) return;
      outHost.replaceChildren();
      try {
        const square = ws.querySelector('#sq').checked;
        const padding = ws.querySelector('#pad').checked;
        const img = current.img;
        const side = square ? Math.min(img.naturalWidth, img.naturalHeight) : Math.max(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - side) / 2;
        const sy = (img.naturalHeight - side) / 2;
        const files = [];
        for (const size of SIZES) {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          const inset = padding ? Math.round(size * 0.08) : 0;
          const box = size - inset * 2;
          ctx.drawImage(img, sx, sy, side, side, inset, inset, box, box);
          const blob = await canvasToBlob(canvas, 'image/png');
          files.push({ size, blob, canvas });
        }
        show(files);
        toast('تم توليد الأيقونات.', 'ok');
      } catch (err) {
        outHost.appendChild(errorBox(humanError(err)));
      }
    };

    function show(files) {
      const box = el(`
        <div class="result" style="margin-top:18px">
          <div class="r-head">${icon('check', 17)} ${files.length} أيقونات جاهزة</div>
          <div class="r-stats"><span>الصيغة: <b>PNG</b></span><span>الحجم الكلي: <b>${fmtBytes(files.reduce((s, f) => s + f.blob.size, 0))}</b></span></div>
          <div class="fav-grid" style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end"></div>
          <div class="field" style="margin:4px 0 0">
            <label>كود الربط في &lt;head&gt;</label>
            <textarea readonly rows="6" class="snip" style="font-family:ui-monospace,Menlo,monospace;font-size:12px;direction:ltr;text-align:left"></textarea>
          </div>
          <div class="r-actions">
            <button class="btn btn-primary" data-act="zip">${icon('download', 18)} تنزيل الكل (ZIP)</button>
            <button class="btn btn-ghost" data-act="copy">نسخ الكود</button>
          </div>
        </div>`);
      const grid = box.querySelector('.fav-grid');
      files.forEach((f) => {
        const cell = el(`<div style="text-align:center">
          <div class="fav-prev" style="width:64px;height:64px;display:grid;place-items:center;background:repeating-conic-gradient(#1a2321 0 25%,#141c1a 0 50%) 0 0/14px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.08);cursor:pointer" title="تنزيل ${f.size}×${f.size}"></div>
          <div style="font-size:11.5px;color:#7d8f8a;margin-top:6px">${f.size}px</div>
        </div>`);
        const c = document.createElement('canvas');
        c.width = f.size; c.height = f.size;
        c.style.width = Math.min(56, f.size) + 'px';
        c.style.height = Math.min(56, f.size) + 'px';
        c.style.imageRendering = f.size <= 48 ? 'pixelated' : 'auto';
        c.getContext('2d').drawImage(f.canvas, 0, 0);
        cell.querySelector('.fav-prev').appendChild(c);
        cell.querySelector('.fav-prev').onclick = () => downloadBlob(f.blob, `favicon-${f.size}x${f.size}.png`);
        grid.appendChild(cell);
      });
      const snip = box.querySelector('.snip');
      snip.value = [
        '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
        '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
        '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
        '<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">',
      ].join('\n');
      box.querySelector('[data-act="copy"]').onclick = async () => {
        try { await navigator.clipboard.writeText(snip.value); toast('تم نسخ الكود.', 'ok'); }
        catch (_) { snip.select(); toast('حدّد الكود وانسخه يدويًا.', 'err'); }
      };
      box.querySelector('[data-act="zip"]').onclick = async () => {
        try {
          const { zipSync } = await loadZip();
          const entries = {};
          for (const f of files) {
            const name = f.size === 180 ? 'apple-touch-icon.png' : `favicon-${f.size}x${f.size}.png`;
            entries[name] = new Uint8Array(await f.blob.arrayBuffer());
          }
          downloadBlob(new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' }), 'favicon-كامل.zip');
        } catch (err) { toast(humanError(err), 'err'); }
      };
      outHost.appendChild(box);
    }
  },
};
