import { el, icon, fmtBytes, downloadBlob, toast, setBusy, progressBar, errorBox, normalizeDigits } from '/js/core/ui.js';
import { dropZone, baseName } from '/js/core/files.js';
import { loadZip, humanError } from '/js/core/libs.js';

/** يضيف كل العناصر الجذرية من نص HTML إلى الحاوية (el() يعيد العنصر الأول فقط). */
function addAll(host, html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  host.append(...t.content.children);
}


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
function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('تعذّر إنشاء الجزء.'))), type, quality);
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
        <div class="panel-title"><span class="step">٢</span> عدد الأجزاء</div>
        <div class="preview" style="display:grid;place-items:center;background:repeating-conic-gradient(#1a2321 0 25%,#141c1a 0 50%) 0 0/22px 22px;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px;margin-bottom:16px">
          <canvas class="pv" style="max-width:100%;max-height:360px;border-radius:8px"></canvas>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="cols">الأعمدة</label>
            <input type="number" id="cols" min="1" max="10" step="1" value="2" inputmode="numeric">
          </div>
          <div class="field">
            <label for="rows">الصفوف</label>
            <input type="number" id="rows" min="1" max="10" step="1" value="2" inputmode="numeric">
          </div>
        </div>
        <div class="kv" id="info"></div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('download', 18)} تقسيم وتنزيل ZIP</button>
          <button class="btn btn-ghost" id="clear">اختيار صورة أخرى</button>
        </div>
        <div class="prog-host"></div>
        <div class="out-host"></div>
      </section>`);

    const opts = ws.querySelector('.opts');
    const pv = ws.querySelector('.pv');
    const colsIn = ws.querySelector('#cols');
    const rowsIn = ws.querySelector('#rows');
    const info = ws.querySelector('#info');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);
    let current = null;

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
        draw();
      } catch (err) { toast(err.message, 'err'); }
    });

    function grid() {
      const num = (inp, d) => {
        const v = Math.round(Number(normalizeDigits(inp.value)));
        return Number.isFinite(v) && v >= 1 ? Math.min(10, v) : d;
      };
      return { cols: num(colsIn, 2), rows: num(rowsIn, 2) };
    }

    function draw() {
      if (!current) return;
      const img = current.img;
      const scale = Math.min(1, 640 / img.naturalWidth);
      pv.width = Math.max(1, Math.round(img.naturalWidth * scale));
      pv.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = pv.getContext('2d');
      ctx.drawImage(img, 0, 0, pv.width, pv.height);
      const { cols, rows } = grid();
      ctx.strokeStyle = 'rgba(53,230,196,.9)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      for (let c = 1; c < cols; c++) {
        const x = Math.round((pv.width * c) / cols) + 0.5;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, pv.height); ctx.stroke();
      }
      for (let r = 1; r < rows; r++) {
        const y = Math.round((pv.height * r) / rows) + 0.5;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(pv.width, y); ctx.stroke();
      }
      ctx.setLineDash([]);
      const tw = Math.round(img.naturalWidth / cols);
      const th = Math.round(img.naturalHeight / rows);
      info.innerHTML = `<span>الأصلية: <b>${img.naturalWidth}×${img.naturalHeight}</b></span>
        <span>الأجزاء: <b>${cols * rows}</b></span>
        <span>مقاس الجزء: <b>${tw}×${th}</b></span>`;
    }

    colsIn.oninput = draw;
    rowsIn.oninput = draw;

    ws.querySelector('#clear').onclick = () => {
      if (current) URL.revokeObjectURL(current.url);
      current = null;
      opts.hidden = true;
    };

    ws.querySelector('#go').onclick = async () => {
      if (!current) return;
      const btn = ws.querySelector('#go');
      setBusy(btn, true, 'جارٍ التقسيم…');
      prog.show();
      try {
        const img = current.img;
        ws.querySelector('.out-host').replaceChildren();
        const { cols, rows } = grid();
        if (cols === 1 && rows === 1) throw new Error('اختر عمودين أو صفين على الأقل — أو استخدم زر التنزيل من أدوات أخرى.');
        const { zipSync } = await loadZip();
        const entries = {};
        let n = 0;
        const total = cols * rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x0 = Math.round((img.naturalWidth * c) / cols);
            const x1 = Math.round((img.naturalWidth * (c + 1)) / cols);
            const y0 = Math.round((img.naturalHeight * r) / rows);
            const y1 = Math.round((img.naturalHeight * (r + 1)) / rows);
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, x1 - x0);
            canvas.height = Math.max(1, y1 - y0);
            canvas.getContext('2d').drawImage(img, x0, y0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
            const blob = await canvasToBlob(canvas, 'image/png');
            entries[`${baseName(current.file.name)}-جزء-${r + 1}-${c + 1}.png`] = new Uint8Array(await blob.arrayBuffer());
            n++;
            prog.set(n, total, `الجزء ${n} من ${total}`);
          }
        }
        const zip = new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' });
        const name = `${baseName(current.file.name)}-${cols}x${rows}.zip`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الأجزاء جاهزة</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>عدد الأجزاء: <b>${total}</b></span><span>الحجم: <b>${fmtBytes(zip.size)}</b></span></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل ZIP</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(zip, name);
        ws.querySelector('.out-host').replaceChildren(box);
        toast('تم التقسيم.', 'ok');
      } catch (err) {
        ws.querySelector('.out-host').replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(btn, false);
        prog.hide();
      }
    };
  },
};
