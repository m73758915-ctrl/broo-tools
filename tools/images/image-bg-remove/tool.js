import { el, icon, fmtBytes, downloadBlob, toast, setBusy, progressBar, errorBox } from '/js/core/ui.js';
import { dropZone, baseName } from '/js/core/files.js';
import { loadZip, humanError } from '/js/core/libs.js';

const ACCEPT = ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";
const MULTI = true;
const OUT_EXT = "png";
const OUT_MIME = "image/png";
const APPLY = (ctx, w, h, o) => {
      let hex = String(o.color || '#ffffff').trim().replace('#', '');
      if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
      if (!/^[0-9a-fA-F]{6}$/.test(hex)) throw new Error('لون الخلفية غير صالح — استخدم صيغة #RRGGBB.');
      const tr = parseInt(hex.slice(0, 2), 16);
      const tg = parseInt(hex.slice(2, 4), 16);
      const tb = parseInt(hex.slice(4, 6), 16);
      const tol = Math.max(0, Math.min(120, Number(o.tol) || 32));
      const d = ctx.getImageData(0, 0, w, h);
      const p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        const dist = Math.sqrt((p[i] - tr) ** 2 + (p[i + 1] - tg) ** 2 + (p[i + 2] - tb) ** 2);
        if (dist <= tol) p[i + 3] = 0;
      }
      ctx.putImageData(d, 0, 0);
    };
const READ = (ws) => ({ color: ws.querySelector('#bc').value, tol: ws.querySelector('#bt').value });
const SUFFIX = "شفافة";
const MAXW = 0;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const isSvg = String(file.name || '').toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml';
    const blob = isSvg ? new Blob([file], { type: 'image/svg+xml' }) : file;
    const url = URL.createObjectURL(blob);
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

/** el() يعيد أول عنصر فقط — نضيف كل الأقسام. */
function addAll(host, html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  host.append(...t.content.children);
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
        <div class="row-2" style="margin-top:8px"><div class="field"><label for="bc">لون الخلفية</label><input type="text" id="bc" value="#ffffff" placeholder="#ffffff"></div><div class="field"><label for="bt">السماحية (0-120)</label><input type="number" id="bt" value="32" min="0" max="120" step="1"></div></div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('image', 18)} أزل الخلفية</button>
          <button class="btn btn-ghost" id="clear">مسح الكل</button>
        </div>
        <div class="prog-host"></div>
      </section>
      <section class="panel out-panel" hidden>
        <div class="panel-title"><span class="step">٢</span> النتيجة</div>
        <div class="kv" id="summary"></div>
        <div class="thumbs" id="thumbs" style="margin-top:16px"></div>
        <div class="actions" id="bulk" style="margin-top:16px"></div>
      </section>`);

    const opts = ws.querySelector('.opts');
    const outPanel = ws.querySelector('.out-panel');
    const listHost = ws.querySelector('.list-host');
    const go = ws.querySelector('#go');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);
    let files = [];

    const drop = dropZone({ accept: ACCEPT, multiple: MULTI, title: 'اسحب الصور هنا أو اضغط للاختيار', hint: 'كل المعالجة داخل متصفحك' });
    ws.querySelector('.drop-host').appendChild(drop);

    drop.addEventListener('files', async (e) => {
      for (const f of e.detail) {
        const isImg = String(f.type || '').indexOf('image/') === 0 || String(f.name || '').toLowerCase().endsWith('.svg');
        if (!isImg) { toast('تخطّينا «' + f.name + '»: ليس صورة.', 'err'); continue; }
        if (!MULTI && files.length) files = [];
        files.push(f);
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
              <div class="f-meta"><span>${fmtBytes(f.size)}</span></div></div>
            <div class="f-actions"><button type="button" class="btn-icon danger" data-act="del" aria-label="إزالة">${icon('x', 15)}</button></div>
          </div>`);
        row.querySelector('[data-act="del"]').onclick = () => { files.splice(i, 1); renderList(); };
        box.appendChild(row);
      });
      listHost.appendChild(box);
      opts.hidden = false;
    }

    ws.querySelector('#clear').onclick = () => { files = []; renderList(); outPanel.hidden = true; prog.hide(); };

    go.onclick = async () => {
      if (!files.length) return;
      outPanel.hidden = true;
      setBusy(go, true, 'جارٍ المعالجة…');
      prog.show();
      try {
        const o = READ(ws);
        const results = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          prog.set(i, files.length, 'الصورة ' + (i + 1) + ' من ' + files.length);
          const { img, url } = await loadImage(f);
          let canvas = document.createElement('canvas');
          canvas.dir = 'ltr';
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.direction = 'ltr';
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(url);
          const replaced = APPLY(ctx, canvas.width, canvas.height, o, img);
          if (replaced) canvas = replaced;
          if (MAXW && canvas.width > MAXW) {
            const s = MAXW / canvas.width;
            const c2 = document.createElement('canvas');
            c2.dir = 'ltr';
            c2.width = Math.round(canvas.width * s);
            c2.height = Math.round(canvas.height * s);
            c2.getContext('2d').drawImage(canvas, 0, 0, c2.width, c2.height);
            canvas = c2;
          }
          const blob = await canvasToBlob(canvas, OUT_MIME, 0.92);
          results.push({ name: baseName(f.name) + '-' + SUFFIX + '.' + OUT_EXT, blob, canvas });
        }
        prog.set(files.length, files.length, 'تم');
        showResults(results);
        toast('تمت المعالجة.', 'ok');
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
      ws.querySelector('#summary').innerHTML = '<span>الصور: <b>' + results.length + '</b></span><span>الحجم الكلي: <b>' + fmtBytes(results.reduce((s, r) => s + r.blob.size, 0)) + '</b></span>';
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
        c.width = Math.max(1, Math.round(r.canvas.width * scale));
        c.height = Math.max(1, Math.round(r.canvas.height * scale));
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
            downloadBlob(new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' }), 'صور-شفافة.zip');
          } catch (err) { toast(humanError(err), 'err'); }
        };
        bulk.appendChild(btn);
      }
    }
  },
};
