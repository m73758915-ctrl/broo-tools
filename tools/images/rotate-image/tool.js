import { el, icon, fmtBytes, downloadBlob, toast, errorBox } from '/js/core/ui.js';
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

/** يرسم الصورة على الكانفس بعد تطبيق الدوران والقلب. maxDim يقصر المعاينة فقط. */
function paint(canvas, img, st, maxDim) {
  const sw = img.naturalWidth, sh = img.naturalHeight;
  const quarter = st.rot % 180 !== 0;
  const orW = quarter ? sh : sw;
  const orH = quarter ? sw : sh;
  const scale = maxDim ? Math.min(1, maxDim / Math.max(orW, orH)) : 1;
  canvas.width = Math.max(1, Math.round(orW * scale));
  canvas.height = Math.max(1, Math.round(orH * scale));
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (st.jpg) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((st.rot * Math.PI) / 180);
  ctx.scale(st.flipH ? -1 : 1, st.flipV ? -1 : 1);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (-sw * scale) / 2, (-sh * scale) / 2, sw * scale, sh * scale);
  ctx.restore();
  return { w: orW, h: orH };
}

export default {
  mount(ws) {
    addAll(ws, `
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر صورة</div>
        <div class="drop-host"></div>
      </section>
      <section class="panel opts" hidden>
        <div class="panel-title"><span class="step">٢</span> التدوير والقلب</div>
        <div class="preview" style="display:grid;place-items:center;background:repeating-conic-gradient(#1a2321 0 25%,#141c1a 0 50%) 0 0/22px 22px;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px;margin-bottom:16px">
          <canvas class="pv" style="max-width:100%;max-height:420px;border-radius:8px;box-shadow:0 10px 30px -18px #000"></canvas>
        </div>
        <div class="field">
          <label>أدوات سريعة</label>
          <div class="actions" style="margin-top:0">
            <button class="btn btn-ghost btn-sm" data-act="ccw">${icon('rotate', 16)} ٩٠° يسار</button>
            <button class="btn btn-ghost btn-sm" data-act="cw">${icon('rotate', 16)} ٩٠° يمين</button>
            <button class="btn btn-ghost btn-sm" data-act="180">١٨٠°</button>
            <button class="btn btn-ghost btn-sm" data-act="fh">قلب أفقي</button>
            <button class="btn btn-ghost btn-sm" data-act="fv">قلب عمودي</button>
            <button class="btn btn-ghost btn-sm" data-act="reset">استعادة</button>
          </div>
        </div>
        <div class="kv" id="state"></div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('download', 18)} تنزيل الصورة</button>
          <button class="btn btn-ghost" id="clear">اختيار صورة أخرى</button>
        </div>
        <div class="out-host"></div>
      </section>`);

    const opts = ws.querySelector('.opts');
    const pv = ws.querySelector('.pv');
    const go = ws.querySelector('#go');
    const clear = ws.querySelector('#clear');
    const outHost = ws.querySelector('.out-host');
    const stateEl = ws.querySelector('#state');
    let current = null;
    let st = { rot: 0, flipH: false, flipV: false, jpg: false };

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
        st = { rot: 0, flipH: false, flipV: false, jpg: f.type === 'image/jpeg' };
        opts.hidden = false;
        outHost.replaceChildren();
        draw();
      } catch (err) { toast(err.message, 'err'); }
    });

    function draw() {
      const dims = paint(pv, current.img, st, 900);
      stateEl.innerHTML = `
        <span>الأصلية: <b>${current.img.naturalWidth}×${current.img.naturalHeight}</b></span>
        <span>بعد التعديل: <b>${dims.w}×${dims.h}</b></span>
        <span>الدوران: <b>${st.rot}°</b></span>
        <span>القلب: <b>${st.flipH && st.flipV ? 'أفقي وعمودي' : st.flipH ? 'أفقي' : st.flipV ? 'عمودي' : 'بلا'}</b></span>`;
    }

    ws.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = () => {
        if (!current) return;
        const a = b.dataset.act;
        if (a === 'cw') st.rot = (st.rot + 90) % 360;
        else if (a === 'ccw') st.rot = (st.rot + 270) % 360;
        else if (a === '180') st.rot = (st.rot + 180) % 360;
        else if (a === 'fh') st.flipH = !st.flipH;
        else if (a === 'fv') st.flipV = !st.flipV;
        else if (a === 'reset') st = { rot: 0, flipH: false, flipV: false, jpg: st.jpg };
        outHost.replaceChildren();
        draw();
      };
    });

    clear.onclick = () => {
      if (current) URL.revokeObjectURL(current.url);
      current = null;
      opts.hidden = true;
      outHost.replaceChildren();
    };

    go.onclick = async () => {
      if (!current) return;
      outHost.replaceChildren();
      try {
        const type = ['image/png', 'image/jpeg', 'image/webp'].includes(current.file.type) ? current.file.type : 'image/png';
        st.jpg = type === 'image/jpeg';
        const canvas = document.createElement('canvas');
        paint(canvas, current.img, st, 0);
        const blob = await canvasToBlob(canvas, type, 0.93);
        const name = `${baseName(current.file.name)}-${st.rot ? 'مدورة' : 'مقلوبة'}.${EXTS[type]}`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الصورة جاهزة</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>المقاس: <b>${canvas.width}×${canvas.height}</b></span><span>الحجم: <b>${fmtBytes(blob.size)}</b></span></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        outHost.appendChild(box);
        toast('الصورة جاهزة.', 'ok');
      } catch (err) {
        outHost.appendChild(errorBox(humanError(err)));
      }
    };
  },
};
