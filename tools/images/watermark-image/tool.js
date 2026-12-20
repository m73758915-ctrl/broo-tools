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
const FONT = 'Tahoma, "Segoe UI", system-ui, sans-serif';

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

function drawText(ctx, w, h, o) {
  const fs = Math.max(10, Math.round((w * o.size) / 100));
  ctx.font = `700 ${fs}px ${FONT}`;
  ctx.globalAlpha = o.opacity;
  ctx.fillStyle = o.color;
  const pad = Math.round(w * 0.03);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(o.text);
  const tw = m.width;
  const th = fs;
  const pos = (boxW, boxH, tw2, th2) => {
    let x = pad, y = pad + th2;
    if (o.pos.endsWith('c')) x = Math.round((boxW - tw2) / 2);
    if (o.pos.endsWith('r')) x = boxW - pad - tw2;
    if (o.pos.startsWith('m')) y = Math.round((boxH + th2) / 2) - Math.round(th2 * 0.15);
    if (o.pos.startsWith('b')) y = boxH - pad;
    return { x, y };
  };
  if (o.tile) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((-25 * Math.PI) / 180);
    const stepX = tw + fs * 2.4;
    const stepY = fs * 3.2;
    const span = Math.ceil(Math.hypot(w, h));
    ctx.textAlign = 'center';
    for (let y = -span; y <= span; y += stepY) {
      for (let x = -span; x <= span; x += stepX) {
        if (o.shadow) { ctx.lineWidth = Math.max(1, fs / 14); ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.strokeText(o.text, x, y); }
        ctx.fillText(o.text, x, y);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    return;
  }
  const { x, y } = pos(w, h, tw, th);
  if (o.shadow) {
    ctx.lineWidth = Math.max(1, fs / 14);
    ctx.strokeStyle = 'rgba(0,0,0,.45)';
    ctx.strokeText(o.text, x, y);
  }
  ctx.fillText(o.text, x, y);
  ctx.globalAlpha = 1;
}

export default {
  mount(ws) {
    addAll(ws, `
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر صورة</div>
        <div class="drop-host"></div>
      </section>
      <section class="panel opts" hidden>
        <div class="panel-title"><span class="step">٢</span> نص العلامة المائية</div>
        <div class="preview" style="display:grid;place-items:center;background:repeating-conic-gradient(#1a2321 0 25%,#141c1a 0 50%) 0 0/22px 22px;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px;margin-bottom:16px">
          <canvas class="pv" style="max-width:100%;max-height:400px;border-radius:8px;box-shadow:0 10px 30px -18px #000"></canvas>
        </div>
        <div class="field">
          <label for="txt">النص</label>
          <input type="text" id="txt" value="أدوات برو" maxlength="60" placeholder="مثال: © اسمك ٢٠٢٦">
        </div>
        <div class="row-2">
          <div class="field">
            <label for="size">حجم الخط: <b id="sizev">٦٪</b> من عرض الصورة</label>
            <input type="range" id="size" min="2" max="20" step="1" value="6" style="width:100%;accent-color:#35e6c4">
          </div>
          <div class="field">
            <label for="op">الشفافية: <b id="opv">٧٥٪</b></label>
            <input type="range" id="op" min="10" max="100" step="5" value="75" style="width:100%;accent-color:#35e6c4">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="color">اللون</label>
            <input type="color" id="color" value="#ffffff" style="width:100%;height:42px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.045)">
          </div>
          <div class="field">
            <label for="pos">الموضع</label>
            <select id="pos">
              <option value="tl">أعلى اليسار</option>
              <option value="tc">أعلى الوسط</option>
              <option value="tr">أعلى اليمين</option>
              <option value="ml">وسط اليسار</option>
              <option value="mc">الوسط</option>
              <option value="mr">وسط اليمين</option>
              <option value="bl" selected>أسفل اليسار</option>
              <option value="bc">أسفل الوسط</option>
              <option value="br">أسفل اليمين</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="tile" style="width:18px;height:18px;accent-color:#35e6c4">
            <span>تكرار العلامة على كل الصورة</span>
          </label>
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="shadow" checked style="width:18px;height:18px;accent-color:#35e6c4">
            <span>حدّ خفيف حول النص ليظهر على أي خلفية</span>
          </label>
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
    let current = null;

    const drop = dropZone({ accept: ACCEPT, title: 'اسحب صورة هنا أو اضغط للاختيار', hint: 'PNG، JPG، WebP' });
    ws.querySelector('.drop-host').appendChild(drop);

    function optsValue() {
      return {
        text: ws.querySelector('#txt').value.trim() || 'أدوات برو',
        size: Number(ws.querySelector('#size').value),
        opacity: Number(ws.querySelector('#op').value) / 100,
        color: ws.querySelector('#color').value,
        pos: ws.querySelector('#pos').value,
        tile: ws.querySelector('#tile').checked,
        shadow: ws.querySelector('#shadow').checked,
      };
    }

    function preview() {
      if (!current) return;
      const { img } = current;
      const maxW = 820;
      const scale = Math.min(1, maxW / img.naturalWidth);
      pv.width = Math.round(img.naturalWidth * scale);
      pv.height = Math.round(img.naturalHeight * scale);
      const ctx = pv.getContext('2d');
      ctx.clearRect(0, 0, pv.width, pv.height);
      ctx.drawImage(img, 0, 0, pv.width, pv.height);
      drawText(ctx, pv.width, pv.height, optsValue());
    }

    ws.querySelector('#txt').oninput = preview;
    ws.querySelector('#pos').onchange = preview;
    ws.querySelector('#color').oninput = preview;
    ws.querySelector('#tile').onchange = preview;
    ws.querySelector('#shadow').onchange = preview;
    ws.querySelector('#size').oninput = (e) => { ws.querySelector('#sizev').textContent = `${e.target.value}٪`; preview(); };
    ws.querySelector('#op').oninput = (e) => { ws.querySelector('#opv').textContent = `${e.target.value}٪`; preview(); };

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
        const type = ['image/png', 'image/jpeg', 'image/webp'].includes(current.file.type) ? current.file.type : 'image/png';
        const canvas = document.createElement('canvas');
        canvas.width = current.img.naturalWidth;
        canvas.height = current.img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (type === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
        ctx.drawImage(current.img, 0, 0);
        drawText(ctx, canvas.width, canvas.height, optsValue());
        const blob = await canvasToBlob(canvas, type, 0.93);
        const name = `${baseName(current.file.name)}-بعلامة.${EXTS[type]}`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الصورة جاهزة</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>المقاس: <b>${canvas.width}×${canvas.height}</b></span><span>الحجم: <b>${fmtBytes(blob.size)}</b></span></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        outHost.appendChild(box);
        toast('تمت إضافة العلامة.', 'ok');
      } catch (err) {
        outHost.appendChild(errorBox(humanError(err)));
      }
    };
  },
};
