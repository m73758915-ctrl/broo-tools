import { el, icon, fmtBytes, downloadBlob, toast, errorBox, normalizeDigits } from '/js/core/ui.js';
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
const MIN = 12;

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

export default {
  mount(ws) {
    addAll(ws, `
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر صورة</div>
        <div class="drop-host"></div>
      </section>
      <section class="panel opts" hidden>
        <div class="panel-title"><span class="step">٢</span> اسحب الإطار لتحديد الجزء</div>
        <div class="crop-stage" style="display:flex;justify-content:center;padding:10px 0 4px">
          <div class="crop-wrap" style="position:relative;line-height:0;touch-action:none;user-select:none;max-width:100%">
            <canvas class="pv" style="display:block;border-radius:10px;cursor:crosshair"></canvas>
            <span class="h nw" data-h="1"></span><span class="h ne" data-h="1"></span>
            <span class="h sw" data-h="1"></span><span class="h se" data-h="1"></span>
          </div>
        </div>
        <div class="field">
          <label>نسبة الإطار</label>
          <div class="seg" id="ratio">
            <button data-r="0" class="is-active">حر</button>
            <button data-r="1">١:١</button>
            <button data-r="1.3333">٤:٣</button>
            <button data-r="1.7778">١٦:٩</button>
            <button data-r="0.75">٣:٤</button>
            <button data-r="0.5625">٩:١٦</button>
          </div>
        </div>
        <div class="row-2">
          <div class="field"><label for="cx">البداية أفقيًا (بكسل)</label><input type="number" id="cx" min="0" step="1" inputmode="numeric"></div>
          <div class="field"><label for="cy">البداية عموديًا (بكسل)</label><input type="number" id="cy" min="0" step="1" inputmode="numeric"></div>
        </div>
        <div class="row-2">
          <div class="field"><label for="cw">العرض (بكسل)</label><input type="number" id="cw" min="1" step="1" inputmode="numeric"></div>
          <div class="field"><label for="ch">الطول (بكسل)</label><input type="number" id="ch" min="1" step="1" inputmode="numeric"></div>
        </div>
        <div class="kv" id="info"></div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('download', 18)} قص وتنزيل</button>
          <button class="btn btn-ghost" id="full">الإطار كامل</button>
          <button class="btn btn-ghost" id="clear">اختيار صورة أخرى</button>
        </div>
        <div class="out-host"></div>
      </section>`);

    const style = document.createElement('style');
    style.textContent = `
      .crop-wrap .h{position:absolute;width:16px;height:16px;border-radius:5px;background:#0b1512;border:2px solid #35e6c4;box-shadow:0 2px 8px rgba(0,0,0,.5);pointer-events:none}
      .crop-wrap .h.nw{transform:translate(-50%,-50%)}
      .crop-wrap .h.ne{transform:translate(50%,-50%)}
      .crop-wrap .h.sw{transform:translate(-50%,50%)}
      .crop-wrap .h.se{transform:translate(50%,50%)}`;
    ws.appendChild(style);

    const opts = ws.querySelector('.opts');
    const wrap = ws.querySelector('.crop-wrap');
    const pv = ws.querySelector('.pv');
    const info = ws.querySelector('#info');
    const outHost = ws.querySelector('.out-host');
    const ins = { cx: ws.querySelector('#cx'), cy: ws.querySelector('#cy'), cw: ws.querySelector('#cw'), ch: ws.querySelector('#ch') };
    let current = null;
    let crop = { x: 0, y: 0, w: 0, h: 0 };
    let aspect = 0;
    let scale = 1;
    let drag = null;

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
        aspect = 0;
        ws.querySelectorAll('#ratio button').forEach((b) => b.classList.toggle('is-active', b.dataset.r === '0'));
        resetCrop();
      } catch (err) { toast(err.message, 'err'); }
    });

    function resetCrop() {
      const img = current.img;
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      crop = {
        x: Math.round((img.naturalWidth - side) / 2),
        y: Math.round((img.naturalHeight - side) / 2),
        w: side,
        h: side,
      };
      render();
    }

    function render() {
      if (!current) return;
      const img = current.img;
      const maxW = Math.min(wrap.parentElement.clientWidth - 20, 780);
      const dispW = Math.max(160, Math.min(maxW, img.naturalWidth));
      const dispH = Math.round((dispW * img.naturalHeight) / img.naturalWidth);
      pv.width = Math.round(dispW);
      pv.height = Math.max(1, dispH);
      pv.style.width = pv.width + 'px';
      pv.style.height = pv.height + 'px';
      scale = pv.width / img.naturalWidth;
      const ctx = pv.getContext('2d');
      ctx.clearRect(0, 0, pv.width, pv.height);
      ctx.drawImage(img, 0, 0, pv.width, pv.height);

      const dx = crop.x * scale, dy = crop.y * scale, dw = crop.w * scale, dh = crop.h * scale;
      ctx.fillStyle = 'rgba(4,8,10,.62)';
      ctx.fillRect(0, 0, pv.width, dy);
      ctx.fillRect(0, dy + dh, pv.width, pv.height - dy - dh);
      ctx.fillRect(0, dy, dx, dh);
      ctx.fillRect(dx + dw, dy, pv.width - dx - dw, dh);
      ctx.strokeStyle = '#35e6c4';
      ctx.lineWidth = 2;
      ctx.strokeRect(dx + 1, dy + 1, Math.max(0, dw - 2), Math.max(0, dh - 2));
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(dx + (dw * i) / 3, dy); ctx.lineTo(dx + (dw * i) / 3, dy + dh); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dx, dy + (dh * i) / 3); ctx.lineTo(dx + dw, dy + (dh * i) / 3); ctx.stroke();
      }

      const corners = { nw: [dx, dy], ne: [dx + dw, dy], sw: [dx, dy + dh], se: [dx + dw, dy + dh] };
      Object.entries(corners).forEach(([k, [x, y]]) => {
        const h = wrap.querySelector('.h.' + k);
        h.style.left = x + 'px';
        h.style.top = y + 'px';
      });

      ins.cx.value = Math.round(crop.x);
      ins.cy.value = Math.round(crop.y);
      ins.cw.value = Math.round(crop.w);
      ins.ch.value = Math.round(crop.h);
      info.innerHTML = `<span>الصورة: <b>${img.naturalWidth}×${img.naturalHeight}</b></span><span>الجزء المحدد: <b>${Math.round(crop.w)}×${Math.round(crop.h)}</b></span>`;
    }

    function clampCrop(r) {
      const img = current.img;
      let { x, y, w, h } = r;
      w = Math.max(MIN, Math.min(w, img.naturalWidth));
      h = Math.max(MIN, Math.min(h, img.naturalHeight));
      x = Math.max(0, Math.min(x, img.naturalWidth - w));
      y = Math.max(0, Math.min(y, img.naturalHeight - h));
      return { x, y, w, h };
    }

    function applyAspect(r) {
      if (!aspect) return r;
      const img = current.img;
      let { x, y, w, h } = r;
      h = w / aspect;
      if (h > img.naturalHeight) { h = img.naturalHeight; w = h * aspect; }
      if (w > img.naturalWidth) { w = img.naturalWidth; h = w / aspect; }
      x = Math.max(0, Math.min(x, img.naturalWidth - w));
      y = Math.max(0, Math.min(y, img.naturalHeight - h));
      return { x, y, w, h };
    }

    wrap.addEventListener('pointerdown', (e) => {
      if (!current) return;
      const rect = wrap.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const d = { x: crop.x * scale, y: crop.y * scale, w: crop.w * scale, h: crop.h * scale };
      const near = (x, y) => Math.abs(px - x) <= 18 && Math.abs(py - y) <= 18;
      let mode = 'new';
      let corner = null;
      if (near(d.x, d.y)) { mode = 'resize'; corner = 'nw'; }
      else if (near(d.x + d.w, d.y)) { mode = 'resize'; corner = 'ne'; }
      else if (near(d.x, d.y + d.h)) { mode = 'resize'; corner = 'sw'; }
      else if (near(d.x + d.w, d.y + d.h)) { mode = 'resize'; corner = 'se'; }
      else if (px > d.x && px < d.x + d.w && py > d.y && py < d.y + d.h) mode = 'move';
      drag = { mode, corner, px, py, start: { ...crop } };
      wrap.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    wrap.addEventListener('pointermove', (e) => {
      if (!drag || !current) return;
      const rect = wrap.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const dx = (px - drag.px) / scale;
      const dy = (py - drag.py) / scale;
      const s = drag.start;
      if (drag.mode === 'move') {
        crop = clampCrop({ x: s.x + dx, y: s.y + dy, w: s.w, h: s.h });
      } else if (drag.mode === 'resize') {
        let x0 = s.x, y0 = s.y, x1 = s.x + s.w, y1 = s.y + s.h;
        if (drag.corner.includes('w')) x0 = s.x + dx; else x1 = s.x + s.w + dx;
        if (drag.corner.includes('n')) y0 = s.y + dy; else y1 = s.y + s.h + dy;
        if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
        if (y1 < y0) { const t = y0; y0 = y1; y1 = t; }
        let r = clampCrop({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
        if (aspect) {
          const w = Math.max(MIN, r.w);
          const h = w / aspect;
          r = clampCrop({ x: drag.corner.includes('w') ? r.x + r.w - w : r.x, y: drag.corner.includes('n') ? r.y + r.h - h : r.y, w, h });
        }
        crop = r;
      } else {
        const x = Math.min(drag.px, px) / scale;
        const y = Math.min(drag.py, py) / scale;
        const w = Math.abs(px - drag.px) / scale;
        const h = Math.abs(py - drag.py) / scale;
        crop = clampCrop({ x, y, w: Math.max(MIN, w), h: Math.max(MIN, h) });
        if (aspect) crop = applyAspect(crop);
      }
      render();
    });

    ['pointerup', 'pointercancel'].forEach((ev) => wrap.addEventListener(ev, () => { drag = null; }));

    ws.querySelectorAll('#ratio button').forEach((b) => {
      b.onclick = () => {
        ws.querySelectorAll('#ratio button').forEach((x) => x.classList.remove('is-active'));
        b.classList.add('is-active');
        aspect = Number(b.dataset.r);
        if (aspect) {
          const img = current.img;
          let w = Math.min(crop.w, img.naturalWidth);
          let h = w / aspect;
          if (h > img.naturalHeight) { h = img.naturalHeight; w = h * aspect; }
          crop = clampCrop({ x: crop.x, y: crop.y, w, h });
        }
        render();
      };
    });

    Object.entries(ins).forEach(([k, inp]) => {
      inp.onchange = () => {
        if (!current) return;
        const v = Number(normalizeDigits(inp.value));
        if (!Number.isFinite(v)) { render(); return; }
        const next = { ...crop };
        if (k === 'cx') next.x = v;
        if (k === 'cy') next.y = v;
        if (k === 'cw') next.w = v;
        if (k === 'ch') next.h = v;
        crop = aspect ? applyAspect(clampCrop(next)) : clampCrop(next);
        render();
      };
    });

    ws.querySelector('#full').onclick = () => {
      if (!current) return;
      crop = { x: 0, y: 0, w: current.img.naturalWidth, h: current.img.naturalHeight };
      aspect = 0;
      ws.querySelectorAll('#ratio button').forEach((b) => b.classList.toggle('is-active', b.dataset.r === '0'));
      render();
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
      try {
        const type = ['image/png', 'image/jpeg', 'image/webp'].includes(current.file.type) ? current.file.type : 'image/png';
        const w = Math.max(1, Math.round(crop.w));
        const h = Math.max(1, Math.round(crop.h));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(current.img, Math.round(crop.x), Math.round(crop.y), w, h, 0, 0, w, h);
        const blob = await canvasToBlob(canvas, type, 0.93);
        const name = `${baseName(current.file.name)}-مقصوص.${EXTS[type]}`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الصورة جاهزة</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>المقاس: <b>${w}×${h}</b></span><span>الحجم: <b>${fmtBytes(blob.size)}</b></span></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        outHost.appendChild(box);
        toast('تم القص.', 'ok');
      } catch (err) {
        outHost.appendChild(errorBox(humanError(err)));
      }
    };

    let rz = 0;
    window.addEventListener('resize', () => {
      clearTimeout(rz);
      rz = setTimeout(() => { if (current && document.body.contains(wrap)) render(); }, 180);
    });
  },
};
