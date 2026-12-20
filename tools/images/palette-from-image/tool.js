import { el, icon, toast, downloadBlob, setBusy, errorBox, fmtBytes } from '/js/core/ui.js';
import { dropZone } from '/js/core/files.js';

const ACCEPT = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تعذّر فتح الصورة — تأكد أنها صورة صالحة.')); };
    img.src = url;
  });
}
const hex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر صورة</div>
        <div class="drop-host"></div>
        <div class="list-host"></div>
        <div class="opts" hidden>
          <div class="field" style="margin-top:18px">
            <label>عدد الألوان</label>
            <div class="seg" id="count">
              <button data-n="4">٤</button>
              <button data-n="6" class="is-active">٦</button>
              <button data-n="8">٨</button>
              <button data-n="10">١٠</button>
            </div>
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go">${icon('palette', 18)} استخرج اللوحة</button>
            <button class="btn btn-ghost" id="clear">مسح</button>
          </div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const listHost = ws.querySelector('.list-host');
    const opts = ws.querySelector('.opts');
    const out = ws.querySelector('.out-host');
    const go = ws.querySelector('#go');
    let file = null;
    let n = 6;

    const drop = dropZone({ accept: ACCEPT, multiple: false, title: 'اسحب صورة هنا أو اضغط للاختيار', hint: 'PNG، JPG، WebP — تُقرأ داخل متصفحك فقط' });
    ws.querySelector('.drop-host').appendChild(drop);

    ws.querySelectorAll('#count button').forEach((b) => {
      b.onclick = () => {
        ws.querySelectorAll('#count button').forEach((x) => x.classList.remove('is-active'));
        b.classList.add('is-active');
        n = Number(b.dataset.n);
        if (file) go.click();
      };
    });

    ws.querySelector('#clear').onclick = () => {
      file = null;
      listHost.replaceChildren();
      out.replaceChildren();
      opts.hidden = true;
      drop.style.display = '';
    };

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) { toast('هذا ليس ملف صورة.', 'err'); return; }
      file = f;
      listHost.replaceChildren(el(`
        <div class="file-list" style="margin-top:12px">
          <div class="frow">
            <span class="f-ico">${icon('image', 17)}</span>
            <div class="f-main"><div class="f-name">${f.name}</div><div class="f-meta"><span>${fmtBytes(f.size)}</span></div></div>
          </div>
        </div>`));
      opts.hidden = false;
      drop.style.display = 'none';
      go.click();
    });

    go.onclick = async () => {
      if (!file) return;
      setBusy(go, true, 'جارٍ التحليل…');
      out.replaceChildren();
      try {
        const { img, url } = await loadImage(file);
        const max = 220;
        const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        const data = ctx.getImageData(0, 0, w, h).data;

        const buckets = new Map();
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 40) continue;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
          const cur = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
          cur.r += r; cur.g += g; cur.b += b; cur.n += 1;
          buckets.set(key, cur);
        }
        if (!buckets.size) throw new Error('الصورة شفافة بالكامل أو ما فيها ألوان.');
        const total = Array.from(buckets.values()).reduce((s, v) => s + v.n, 0);
        const colors = Array.from(buckets.values())
          .map((v) => ({ r: Math.round(v.r / v.n), g: Math.round(v.g / v.n), b: Math.round(v.b / v.n), n: v.n }))
          .sort((a, b) => b.n - a.n)
          .slice(0, n);

        const list = colors.map((c) => ({
          hex: hex(c.r, c.g, c.b),
          rgb: `rgb(${c.r}, ${c.g}, ${c.b})`,
          pct: (c.n / total) * 100,
        }));
        const text = list.map((c) => `${c.hex}  ${c.rgb}  ${c.pct.toFixed(1)}٪`).join('\n');
        const css = ':root {\n' + list.map((c, i) => `  --color-${i + 1}: ${c.hex};`).join('\n') + '\n}';

        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} اللوحة المستخرجة</div>
            <div class="swatches" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px;margin-top:12px"></div>
            <div class="r-stats" style="margin-top:14px">
              <span>عدد الألوان: <b>${list.length}</b></span>
              <span>المساحة المفحوصة: <b>${w}×${h}</b></span>
            </div>
            <div class="actions" style="margin-top:12px">
              <button class="btn btn-ghost" id="cp">${icon('file', 16)} نسخ HEX</button>
              <button class="btn btn-ghost" id="dl">${icon('download', 16)} تنزيل CSS</button>
            </div>
          </div>`);

        const sw = box.querySelector('.swatches');
        list.forEach((c) => {
          const dark = luma(...Object.values({ 0: parseInt(c.hex.slice(1, 3), 16), 1: parseInt(c.hex.slice(3, 5), 16), 2: parseInt(c.hex.slice(5, 7), 16) })) < 140;
          sw.appendChild(el(`
            <div class="swatch" style="background:${c.hex};color:${dark ? '#fff' : '#0b1a17'};padding:14px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.12)">
              <div style="font-weight:700;direction:ltr;text-align:left">${c.hex.toUpperCase()}</div>
              <div style="font-size:12px;opacity:.85;direction:ltr;text-align:left">${c.rgb}</div>
              <div style="font-size:12px;opacity:.75">${c.pct.toFixed(1)}٪</div>
            </div>`));
        });

        box.querySelector('#cp').onclick = () => {
          const t = list.map((c) => c.hex.toUpperCase()).join(', ');
          if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(() => toast('نُسخت الأكواد'));
          else toast(t);
        };
        box.querySelector('#dl').onclick = () => downloadBlob(new Blob([css], { type: 'text/css;charset=utf-8' }), 'palette.css');
        out.replaceChildren(box);
        toast('تم استخراج اللوحة.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(err.message || 'تعذّر التحليل.'));
      } finally {
        setBusy(go, false);
      }
    };
  },
};
