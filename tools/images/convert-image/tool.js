import { el, icon, fmtBytes, downloadBlob, toast, setBusy, progressBar, errorBox } from '/js/core/ui.js';
import { dropZone, baseName } from '/js/core/files.js';
import { loadZip, humanError } from '/js/core/libs.js';

/** يضيف كل العناصر الجذرية من نص HTML إلى الحاوية (el() يعيد العنصر الأول فقط). */
function addAll(host, html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  host.append(...t.content.children);
}


const ACCEPT = '.png,.jpg,.jpeg,.webp,.bmp,.gif,image/png,image/jpeg,image/webp,image/bmp,image/gif';
const TYPES = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };
const EXTS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/bmp': 'bmp', 'image/gif': 'gif' };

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
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('صيغة الناتج غير مدعومة في هذا المتصفح — جرّب صيغة أخرى.'))), type, quality);
  });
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
        <div class="panel-title"><span class="step">٢</span> الصيغة المطلوبة</div>
        <div class="field">
          <label>حوّل إلى</label>
          <div class="seg" id="fmt">
            <button data-fmt="png">PNG</button>
            <button data-fmt="jpeg" class="is-active">JPG</button>
            <button data-fmt="webp">WebP</button>
          </div>
          <div class="hint" id="fmt-hint"></div>
        </div>
        <div class="row-2">
          <div class="field" id="q-field">
            <label for="q">الجودة: <b id="qv">٩٢٪</b></label>
            <input type="range" id="q" min="40" max="100" step="2" value="92" style="width:100%;accent-color:#35e6c4">
          </div>
          <div class="field" id="bg-field">
            <label for="bg">لون الخلفية (بدل الشفافية)</label>
            <input type="color" id="bg" value="#ffffff" style="width:100%;height:42px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.045)">
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('image', 18)} تحويل الصور</button>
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
    const go = ws.querySelector('#go');
    const clear = ws.querySelector('#clear');
    const q = ws.querySelector('#q');
    const qv = ws.querySelector('#qv');
    const bg = ws.querySelector('#bg');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);

    let files = [];
    let fmt = 'jpeg';

    const drop = dropZone({ accept: ACCEPT, multiple: true, title: 'اسحب الصور هنا أو اضغط للاختيار', hint: 'PNG، JPG، WebP، BMP — عدة صور معًا' });
    ws.querySelector('.drop-host').appendChild(drop);

    drop.addEventListener('files', async (e) => {
      for (const f of e.detail) {
        if (!/^image\//.test(f.type)) { toast(`تخطّينا «${f.name}»: ليس صورة.`, 'err'); continue; }
        try {
          const { img, url } = await loadImage(f);
          URL.revokeObjectURL(url);
          f.meta = `${img.naturalWidth}×${img.naturalHeight} · ${(EXTS[f.type] || 'صورة').toUpperCase()}`;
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
              <div class="f-meta"><span>${fmtBytes(f.size)}</span><span>${f.meta || ''}</span></div></div>
            <div class="f-actions"><button type="button" class="btn-icon danger" data-act="del" aria-label="إزالة">${icon('x', 15)}</button></div>
          </div>`);
        row.querySelector('[data-act="del"]').onclick = () => { files.splice(i, 1); renderList(); };
        box.appendChild(row);
      });
      listHost.appendChild(box);
      opts.hidden = false;
      syncFormat();
    }

    function syncFormat() {
      const lossy = fmt !== 'png';
      ws.querySelector('#q-field').style.display = lossy ? '' : 'none';
      ws.querySelector('#bg-field').style.display = fmt === 'jpeg' ? '' : 'none';
      ws.querySelector('#fmt-hint').textContent =
        fmt === 'png' ? 'PNG بلا فقدان ويدعم الشفافية، وحجمه أكبر عادةً.'
        : fmt === 'jpeg' ? 'JPG أصغر حجمًا، ولا يدعم الشفافية — تُملأ بخلفية بيضاء أو اللون الذي تختاره.'
        : 'WebP أصغر من JPG مع دعم الشفافية، ومدعوم في كل المتصفحات الحديثة.';
      go.innerHTML = `${icon('image', 18)} تحويل إلى ${fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}`;
    }

    ws.querySelectorAll('#fmt button').forEach((b) => {
      b.onclick = () => {
        ws.querySelectorAll('#fmt button').forEach((x) => x.classList.remove('is-active'));
        b.classList.add('is-active');
        fmt = b.dataset.fmt;
        syncFormat();
      };
    });
    q.oninput = () => { qv.textContent = `${q.value}٪`; };
    clear.onclick = () => { files = []; renderList(); outPanel.hidden = true; prog.hide(); };

    go.onclick = async () => {
      if (!files.length) return;
      setBusy(go, true, 'جارٍ التحويل…');
      prog.show();
      outPanel.hidden = true;
      try {
        const type = TYPES[fmt];
        const results = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          prog.set(i, files.length, `الصورة ${i + 1} من ${files.length}`);
          const { img, url } = await loadImage(f);
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (fmt === 'jpeg') { ctx.fillStyle = bg.value; ctx.fillRect(0, 0, canvas.width, canvas.height); }
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(url);
          const blob = await canvasToBlob(canvas, type, Number(q.value) / 100);
          results.push({ name: `${baseName(f.name)}.${EXTS[type]}`, blob, before: f.size, after: blob.size, w: canvas.width, h: canvas.height });
        }
        prog.set(files.length, files.length, 'تم');
        showResults(results);
        toast('تم التحويل.', 'ok');
      } catch (err) {
        outPanel.hidden = false;
        ws.querySelector('.list-host-2').replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        prog.hide();
      }
    };

    function showResults(results) {
      const before = results.reduce((s, r) => s + r.before, 0);
      const after = results.reduce((s, r) => s + r.after, 0);
      outPanel.hidden = false;
      ws.querySelector('#summary').innerHTML = `
        <span>الصور: <b>${results.length}</b></span>
        <span>قبل: <b>${fmtBytes(before)}</b></span>
        <span>بعد: <b>${fmtBytes(after)}</b></span>`;
      const box = el('<div class="file-list"></div>');
      results.forEach((r) => {
        const row = el(`
          <div class="frow">
            <span class="f-ico">${icon('check', 17)}</span>
            <div class="f-main"><div class="f-name">${r.name}</div>
              <div class="f-meta"><span>${r.w}×${r.h}</span><span>${fmtBytes(r.blob.size)}</span></div></div>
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
            downloadBlob(new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' }), 'صور-محوّلة.zip');
          } catch (err) { toast(humanError(err), 'err'); }
        };
        bulk.appendChild(btn);
      }
    }
  },
};
