import { el, icon, fmtBytes, downloadBlob, toast, setBusy, errorBox } from '/js/core/ui.js';
import { dropZone, baseName } from '/js/core/files.js';
import { humanError } from '/js/core/libs.js';

/** يضيف كل العناصر الجذرية من نص HTML إلى الحاوية (el() يعيد العنصر الأول فقط). */
function addAll(host, html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  host.append(...t.content.children);
}


const ACCEPT = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';
const EXTS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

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
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('تعذّر إنشاء الصورة الناتجة.'))), type, quality);
  });
}

/** تمريرة تمويه صندوقي أفقي أو عمودي بمجاميع بادئة (سريعة وخطّية). */
function blurPass(src, dst, w, h, r, horizontal) {
  const lineLen = horizontal ? w : h;
  const lines = horizontal ? h : w;
  const stepX = horizontal ? 4 : w * 4;
  const stepLine = horizontal ? w * 4 : 4;
  const pr = new Int32Array(lineLen + 1);
  const pg = new Int32Array(lineLen + 1);
  const pb = new Int32Array(lineLen + 1);
  const pa = new Int32Array(lineLen + 1);
  for (let l = 0; l < lines; l++) {
    const base = l * stepLine;
    pr[0] = pg[0] = pb[0] = pa[0] = 0;
    for (let i = 0; i < lineLen; i++) {
      const o = base + i * stepX;
      pr[i + 1] = pr[i] + src[o];
      pg[i + 1] = pg[i] + src[o + 1];
      pb[i + 1] = pb[i] + src[o + 2];
      pa[i + 1] = pa[i] + src[o + 3];
    }
    for (let i = 0; i < lineLen; i++) {
      let a = i - r;
      let b = i + r;
      if (a < 0) a = 0;
      if (b > lineLen - 1) b = lineLen - 1;
      const n = b - a + 1;
      const o = base + i * stepX;
      dst[o] = (pr[b + 1] - pr[a]) / n;
      dst[o + 1] = (pg[b + 1] - pg[a]) / n;
      dst[o + 2] = (pb[b + 1] - pb[a]) / n;
      dst[o + 3] = (pa[b + 1] - pa[a]) / n;
    }
  }
}

function blurCanvas(canvas, radius, rounds = 2) {
  if (radius < 1) return;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = canvas.width, h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const a = imgData.data;
  const b = new Uint8ClampedArray(a.length);
  for (let k = 0; k < rounds; k++) {
    blurPass(a, b, w, h, radius, true);
    blurPass(b, a, w, h, radius, false);
  }
  ctx.putImageData(imgData, 0, 0);
}

export default {
  mount(ws) {
    addAll(ws, `
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر صورة</div>
        <div class="drop-host"></div>
      </section>
      <section class="panel opts" hidden>
        <div class="panel-title"><span class="step">٢</span> قوة التمويه</div>
        <div class="preview" style="display:grid;place-items:center;background:repeating-conic-gradient(#1a2321 0 25%,#141c1a 0 50%) 0 0/22px 22px;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px;margin-bottom:16px">
          <canvas class="pv" style="max-width:100%;max-height:400px;border-radius:8px;box-shadow:0 10px 30px -18px #000"></canvas>
        </div>
        <div class="field">
          <label for="r">القوة: <b id="rv">٨</b> بكسل</label>
          <input type="range" id="r" min="0" max="30" step="1" value="8" style="width:100%;accent-color:#35e6c4">
          <div class="hint">القيمة تُقاس على مقاس المعاينة؛ عند التنزيل يُطبَّق التمويه بمقياس الصورة الكاملة.</div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('download', 18)} تنزيل الصورة</button>
          <button class="btn btn-ghost" id="clear">اختيار صورة أخرى</button>
        </div>
        <div class="out-host"></div>
      </section>`);

    const opts = ws.querySelector('.opts');
    const pv = ws.querySelector('.pv');
    const outHost = ws.querySelector('.out-host');
    const rIn = ws.querySelector('#r');
    const rv = ws.querySelector('#rv');
    let current = null;
    let timer = 0;

    const drop = dropZone({ accept: ACCEPT, title: 'اسحب صورة هنا أو اضغط للاختيار', hint: 'PNG، JPG، WebP' });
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
        preview();
      } catch (err) { toast(err.message, 'err'); }
    });

    function preview() {
      if (!current) return;
      const img = current.img;
      const scale = Math.min(1, 680 / img.naturalWidth);
      pv.width = Math.max(1, Math.round(img.naturalWidth * scale));
      pv.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = pv.getContext('2d', { willReadFrequently: true });
      ctx.clearRect(0, 0, pv.width, pv.height);
      ctx.drawImage(img, 0, 0, pv.width, pv.height);
      const radius = Number(rIn.value) * (pv.width / img.naturalWidth);
      blurCanvas(pv, Math.max(0, Math.round(radius)), 2);
      rv.textContent = rIn.value;
    }

    rIn.oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(preview, 120);
    };

    ws.querySelector('#clear').onclick = () => {
      if (current) URL.revokeObjectURL(current.url);
      current = null;
      opts.hidden = true;
      outHost.replaceChildren();
    };

    ws.querySelector('#go').onclick = async () => {
      if (!current) return;
      outHost.replaceChildren();
      const btn = ws.querySelector('#go');
      setBusy(btn, true, 'جارٍ التمويه…');
      try {
        const type = ['image/png', 'image/jpeg', 'image/webp'].includes(current.file.type) ? current.file.type : 'image/png';
        const canvas = document.createElement('canvas');
        canvas.width = current.img.naturalWidth;
        canvas.height = current.img.naturalHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (type === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
        ctx.drawImage(current.img, 0, 0);
        blurCanvas(canvas, Number(rIn.value), 2);
        const blob = await canvasToBlob(canvas, type, 0.92);
        const name = `${baseName(current.file.name)}-مموّهة.${EXTS[type]}`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الصورة جاهزة</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>المقاس: <b>${canvas.width}×${canvas.height}</b></span><span>الحجم: <b>${fmtBytes(blob.size)}</b></span></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        outHost.appendChild(box);
        toast('تم التمويه.', 'ok');
      } catch (err) {
        outHost.appendChild(errorBox(humanError(err)));
      } finally {
        setBusy(btn, false);
      }
    };
  },
};
