import { el, icon, fmtBytes, downloadBlob, toast, setBusy, progressBar, errorBox } from '/js/core/ui.js';
import { dropZone, baseName } from '/js/core/files.js';
import { loadZip, humanError } from '/js/core/libs.js';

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

/** يطبّق السطوع والتباين والتشبع على بيانات الكانفس. القيم: 100 = بلا تغيير. */
function applyAdjust(ctx, w, h, { brightness, contrast, saturation }) {
  const data = ctx.getImageData(0, 0, w, h);
  const p = data.data;
  const b = brightness / 100;
  const c = contrast / 100;
  const s = saturation / 100;
  for (let i = 0; i < p.length; i += 4) {
    let r = p[i] * b, g = p[i + 1] * b, bl = p[i + 2] * b;
    r = (r - 128) * c + 128;
    g = (g - 128) * c + 128;
    bl = (bl - 128) * c + 128;
    const lum = 0.299 * r + 0.587 * g + 0.114 * bl;
    r = lum + (r - lum) * s;
    g = lum + (g - lum) * s;
    bl = lum + (bl - lum) * s;
    p[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    p[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    p[i + 2] = bl < 0 ? 0 : bl > 255 ? 255 : bl;
  }
  ctx.putImageData(data, 0, 0);
}

export default {
  mount(ws) {
    addAll(ws, `
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر الصور</div>
        <div class="drop-host"></div>
        <div class="list-host"></div>
      </section>
      <section class="panel opts" hidden>
        <div class="panel-title"><span class="step">٢</span> التعديلات</div>
        <div class="preview" style="display:grid;place-items:center;background:repeating-conic-gradient(#1a2321 0 25%,#141c1a 0 50%) 0 0/22px 22px;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px;margin-bottom:16px">
          <canvas class="pv" style="max-width:100%;max-height:380px;border-radius:8px;box-shadow:0 10px 30px -18px #000"></canvas>
        </div>
        <div class="field">
          <label for="bright">السطوع: <b id="brightv">١٠٠٪</b></label>
          <input type="range" id="bright" min="30" max="180" step="2" value="100" style="width:100%;accent-color:#35e6c4">
        </div>
        <div class="field">
          <label for="contrast">التباين: <b id="contrastv">١٠٠٪</b></label>
          <input type="range" id="contrast" min="30" max="200" step="2" value="100" style="width:100%;accent-color:#35e6c4">
        </div>
        <div class="field">
          <label for="sat">التشبع: <b id="satv">١٠٠٪</b></label>
          <input type="range" id="sat" min="0" max="220" step="2" value="100" style="width:100%;accent-color:#35e6c4">
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('download', 18)} تطبيق وتنزيل</button>
          <button class="btn btn-ghost" id="reset">استعادة الأصل</button>
          <button class="btn btn-ghost" id="clear">مسح الكل</button>
        </div>
        <div class="prog-host"></div>
      </section>
      <section class="panel out-panel" hidden>
        <div class="panel-title"><span class="step">٣</span> النتيجة</div>
        <div class="kv" id="summary"></div>
        <div class="list-host-2" style="margin-top:14px"></div>
        <div class="actions" id="bulk"></div>
      </section>`);

    const opts = ws.querySelector('.opts');
    const outPanel = ws.querySelector('.out-panel');
    const listHost = ws.querySelector('.list-host');
    const pv = ws.querySelector('.pv');
    const go = ws.querySelector('#go');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);
    const inputs = {
      bright: ws.querySelector('#bright'),
      contrast: ws.querySelector('#contrast'),
      sat: ws.querySelector('#sat'),
    };
    let files = [];
    let current = null;

    const drop = dropZone({ accept: ACCEPT, multiple: true, title: 'اسحب الصور هنا أو اضغط للاختيار', hint: 'المعاينة على أول صورة، والتعديل يُطبّق على الكل' });
    ws.querySelector('.drop-host').appendChild(drop);

    drop.addEventListener('files', async (e) => {
      for (const f of e.detail) {
        if (!/^image\//.test(f.type)) { toast(`تخطّينا «${f.name}»: ليس صورة.`, 'err'); continue; }
        try {
          const { img, url } = await loadImage(f);
          f.meta = `${img.naturalWidth}×${img.naturalHeight}`;
          files.push({ file: f, img, url });
        } catch (err) { toast(err.message, 'err'); }
      }
      renderList();
    });

    function renderList() {
      listHost.replaceChildren();
      if (!files.length) { opts.hidden = true; return; }
      const box = el('<div class="file-list"></div>');
      files.forEach((it, i) => {
        const row = el(`
          <div class="frow">
            <span class="f-idx">${i + 1}</span>
            <span class="f-ico">${icon('image', 17)}</span>
            <div class="f-main"><div class="f-name">${it.file.name}</div>
              <div class="f-meta"><span>${it.file.meta || ''}</span><span>${fmtBytes(it.file.size)}</span></div></div>
            <div class="f-actions"><button type="button" class="btn-icon danger" data-act="del" aria-label="إزالة">${icon('x', 15)}</button></div>
          </div>`);
        row.querySelector('[data-act="del"]').onclick = () => {
          URL.revokeObjectURL(files[i].url);
          files.splice(i, 1);
          renderList();
        };
        box.appendChild(row);
      });
      listHost.appendChild(box);
      opts.hidden = false;
      current = files[0];
      preview();
    }

    function values() {
      return {
        brightness: Number(inputs.bright.value),
        contrast: Number(inputs.contrast.value),
        saturation: Number(inputs.sat.value),
      };
    }

    function preview() {
      if (!current) return;
      const img = current.img;
      const scale = Math.min(1, 700 / img.naturalWidth);
      pv.width = Math.round(img.naturalWidth * scale);
      pv.height = Math.round(img.naturalHeight * scale);
      const ctx = pv.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, pv.width, pv.height);
      applyAdjust(ctx, pv.width, pv.height, values());
      ws.querySelector('#brightv').textContent = `${inputs.bright.value}٪`;
      ws.querySelector('#contrastv').textContent = `${inputs.contrast.value}٪`;
      ws.querySelector('#satv').textContent = `${inputs.sat.value}٪`;
    }

    Object.values(inputs).forEach((inp) => { inp.oninput = preview; });
    ws.querySelector('#reset').onclick = () => {
      inputs.bright.value = 100;
      inputs.contrast.value = 100;
      inputs.sat.value = 100;
      preview();
    };
    ws.querySelector('#clear').onclick = () => {
      files.forEach((f) => URL.revokeObjectURL(f.url));
      files = [];
      current = null;
      renderList();
      outPanel.hidden = true;
    };

    go.onclick = async () => {
      if (!files.length) return;
      outPanel.hidden = true;
      setBusy(go, true, 'جارٍ التعديل…');
      prog.show();
      try {
        const v = values();
        const results = [];
        for (let i = 0; i < files.length; i++) {
          prog.set(i, files.length, `الصورة ${i + 1} من ${files.length}`);
          const { img } = files[i];
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);
          applyAdjust(ctx, canvas.width, canvas.height, v);
          const type = ['image/png', 'image/jpeg', 'image/webp'].includes(files[i].file.type) ? files[i].file.type : 'image/png';
          const blob = await canvasToBlob(canvas, type, 0.93);
          results.push({ name: `${baseName(files[i].file.name)}-معدّلة.${EXTS[type]}`, blob });
        }
        prog.set(files.length, files.length, 'تم');
        showResults(results);
        toast('تم التعديل.', 'ok');
      } catch (err) {
        outPanel.hidden = false;
        ws.querySelector('.list-host-2').replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        prog.hide();
      }
    };

    function showResults(results) {
      outPanel.hidden = false;
      ws.querySelector('#summary').innerHTML = `<span>الصور: <b>${results.length}</b></span><span>الحجم الكلي: <b>${fmtBytes(results.reduce((s, r) => s + r.blob.size, 0))}</b></span>`;
      const box = el('<div class="file-list"></div>');
      results.forEach((r) => {
        const row = el(`
          <div class="frow">
            <span class="f-ico">${icon('check', 17)}</span>
            <div class="f-main"><div class="f-name">${r.name}</div>
              <div class="f-meta"><span>${fmtBytes(r.blob.size)}</span></div></div>
            <div class="f-actions"><button type="button" class="btn-icon" data-act="dl" title="تنزيل">${icon('download', 16)}</button></div>
          </div>`);
        row.querySelector('[data-act="dl"]').onclick = () => downloadBlob(r.blob, r.name);
        box.appendChild(row);
      });
      ws.querySelector('.list-host-2').replaceChildren(box);
      const bulk = ws.querySelector('#bulk');
      bulk.replaceChildren();
      if (results.length > 1) {
        const btn = el(`<button class="btn btn-ghost">${icon('download', 17)} تنزيل الكل (ZIP)</button>`);
        btn.onclick = async () => {
          try {
            const { zipSync } = await loadZip();
            const entries = {};
            for (const r of results) entries[r.name] = new Uint8Array(await r.blob.arrayBuffer());
            downloadBlob(new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' }), 'صور-معدّلة.zip');
          } catch (err) { toast(humanError(err), 'err'); }
        };
        bulk.appendChild(btn);
      }
    }
  },
};
