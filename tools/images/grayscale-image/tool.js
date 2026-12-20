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

/** يحوّل بيانات الصورة حسب النمط: gray / sepia / bw */
function applyTone(ctx, w, h, kind) {
  const data = ctx.getImageData(0, 0, w, h);
  const p = data.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    if (kind === 'gray') {
      const v = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      p[i] = p[i + 1] = p[i + 2] = v;
    } else if (kind === 'sepia') {
      p[i] = Math.min(255, Math.round(0.393 * r + 0.769 * g + 0.189 * b));
      p[i + 1] = Math.min(255, Math.round(0.349 * r + 0.686 * g + 0.168 * b));
      p[i + 2] = Math.min(255, Math.round(0.272 * r + 0.534 * g + 0.131 * b));
    } else {
      const v = 0.299 * r + 0.587 * g + 0.114 * b;
      const t = v < 128 ? 0 : 255;
      p[i] = p[i + 1] = p[i + 2] = t;
    }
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
        <div class="panel-title"><span class="step">٢</span> نوع التحويل</div>
        <div class="field">
          <label>النمط</label>
          <div class="seg" id="kind">
            <button data-kind="gray" class="is-active">رمادي</button>
            <button data-kind="sepia">سيبيا (بني دافئ)</button>
            <button data-kind="bw">أبيض وأسود حاد</button>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('layers', 18)} تحويل</button>
          <button class="btn btn-ghost" id="clear">مسح الكل</button>
        </div>
        <div class="prog-host"></div>
      </section>
      <section class="panel out-panel" hidden>
        <div class="panel-title"><span class="step">٣</span> النتيجة</div>
        <div class="kv" id="summary"></div>
        <div class="thumbs" id="thumbs" style="margin-top:16px"></div>
        <div class="actions" id="bulk" style="margin-top:16px"></div>
      </section>`);

    const opts = ws.querySelector('.opts');
    const outPanel = ws.querySelector('.out-panel');
    const listHost = ws.querySelector('.list-host');
    const go = ws.querySelector('#go');
    const clear = ws.querySelector('#clear');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);

    let files = [];
    let kind = 'gray';

    const drop = dropZone({ accept: ACCEPT, multiple: true, title: 'اسحب الصور هنا أو اضغط للاختيار', hint: 'PNG، JPG، WebP' });
    ws.querySelector('.drop-host').appendChild(drop);

    drop.addEventListener('files', async (e) => {
      for (const f of e.detail) {
        if (!/^image\//.test(f.type)) { toast(`تخطّينا «${f.name}»: ليس صورة.`, 'err'); continue; }
        try {
          const { img, url } = await loadImage(f);
          URL.revokeObjectURL(url);
          f.meta = `${img.naturalWidth}×${img.naturalHeight}`;
          files.push(f);
        } catch (err) { toast(err.message, 'err'); }
      }
      renderList();
    });

    function renderList() {
      listHost.replaceChildren();
      if (!files.length) { opts.hidden = true; return; }
      const box = el('<div class="file-list"></div>');
      files.forEach((f, i) => {
        const row = el(`
          <div class="frow">
            <span class="f-idx">${i + 1}</span>
            <span class="f-ico">${icon('image', 17)}</span>
            <div class="f-main"><div class="f-name">${f.name}</div>
              <div class="f-meta"><span>${f.meta || ''}</span><span>${fmtBytes(f.size)}</span></div></div>
            <div class="f-actions"><button type="button" class="btn-icon danger" data-act="del" aria-label="إزالة">${icon('x', 15)}</button></div>
          </div>`);
        row.querySelector('[data-act="del"]').onclick = () => { files.splice(i, 1); renderList(); };
        box.appendChild(row);
      });
      listHost.appendChild(box);
      opts.hidden = false;
    }

    ws.querySelectorAll('#kind button').forEach((b) => {
      b.onclick = () => {
        ws.querySelectorAll('#kind button').forEach((x) => x.classList.remove('is-active'));
        b.classList.add('is-active');
        kind = b.dataset.kind;
      };
    });
    clear.onclick = () => { files = []; renderList(); outPanel.hidden = true; prog.hide(); };

    go.onclick = async () => {
      if (!files.length) return;
      outPanel.hidden = true;
      setBusy(go, true, 'جارٍ التحويل…');
      prog.show();
      try {
        const results = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          prog.set(i, files.length, `الصورة ${i + 1} من ${files.length}`);
          const { img, url } = await loadImage(f);
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(url);
          applyTone(ctx, canvas.width, canvas.height, kind);
          const type = ['image/png', 'image/jpeg', 'image/webp'].includes(f.type) ? f.type : 'image/png';
          const blob = await canvasToBlob(canvas, type, 0.92);
          results.push({ name: `${baseName(f.name)}-${kind === 'sepia' ? 'سيبيا' : kind === 'bw' ? 'أبيض-وأسود' : 'رمادي'}.${EXTS[type]}`, blob, canvas });
        }
        prog.set(files.length, files.length, 'تم');
        showResults(results);
        toast('تم التحويل.', 'ok');
      } catch (err) {
        outPanel.hidden = false;
        ws.querySelector('#thumbs').replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        prog.hide();
      }
    };

    function showResults(results) {
      outPanel.hidden = false;
      ws.querySelector('#summary').innerHTML = `<span>الصور: <b>${results.length}</b></span><span>الحجم الكلي: <b>${fmtBytes(results.reduce((s, r) => s + r.blob.size, 0))}</b></span>`;
      const thumbs = ws.querySelector('#thumbs');
      thumbs.replaceChildren();
      results.forEach((r) => {
        const card = el(`
          <div class="thumb">
            <div class="t-canvas"></div>
            <div class="t-bar"><span class="t-num">${fmtBytes(r.blob.size)}</span>
              <button class="btn-icon" data-act="dl" title="تنزيل" aria-label="تنزيل">${icon('download', 15)}</button></div>
          </div>`);
        const c = document.createElement('canvas');
        const scale = Math.min(1, 260 / Math.max(r.canvas.width, r.canvas.height));
        c.width = Math.round(r.canvas.width * scale);
        c.height = Math.round(r.canvas.height * scale);
        c.getContext('2d').drawImage(r.canvas, 0, 0, c.width, c.height);
        card.querySelector('.t-canvas').appendChild(c);
        card.querySelector('[data-act="dl"]').onclick = () => downloadBlob(r.blob, r.name);
        thumbs.appendChild(card);
      });
      const bulk = ws.querySelector('#bulk');
      bulk.replaceChildren();
      if (results.length > 1) {
        const btn = el(`<button class="btn btn-ghost">${icon('download', 17)} تنزيل الكل (ZIP)</button>`);
        btn.onclick = async () => {
          try {
            const { zipSync } = await loadZip();
            const entries = {};
            for (const r of results) entries[r.name] = new Uint8Array(await r.blob.arrayBuffer());
            downloadBlob(new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' }), 'صور-رمادية.zip');
          } catch (err) { toast(humanError(err), 'err'); }
        };
        bulk.appendChild(btn);
      }
    }
  },
};
