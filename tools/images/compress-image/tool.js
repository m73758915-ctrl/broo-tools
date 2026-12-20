import { el, icon, fmtBytes, downloadBlob, toast, setBusy, progressBar, errorBox } from '/js/core/ui.js';
import { dropZone, baseName } from '/js/core/files.js';
import { loadZip, humanError } from '/js/core/libs.js';

/** يضيف كل العناصر الجذرية من نص HTML إلى الحاوية (el() يعيد العنصر الأول فقط). */
function addAll(host, html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  host.append(...t.content.children);
}


const ACCEPT = '.png,.jpg,.jpeg,.webp,.bmp,image/png,image/jpeg,image/webp,image/bmp';
const TYPES = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };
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
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('تعذّر إنشاء الصورة الناتجة — جرّب صيغة أخرى.'))), type, quality);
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
        <div class="panel-title"><span class="step">٢</span> إعدادات الضغط</div>
        <div class="field">
          <label for="q">الجودة: <b id="qv">٨٠٪</b></label>
          <input type="range" id="q" min="10" max="100" step="5" value="80" style="width:100%;accent-color:#35e6c4">
          <div class="hint">كلّما قلّت الجودة صغر الحجم. ٧٥–٨٥٪ عادةً بلا فرق ملحوظ بالعين.</div>
        </div>
        <div class="field">
          <label>صيغة الناتج</label>
          <div class="seg" id="fmt">
            <button data-fmt="same" class="is-active">نفس الصيغة</button>
            <button data-fmt="jpeg">JPG</button>
            <button data-fmt="webp">WebP</button>
          </div>
          <div class="hint">JPG وWebP يعطيان أصغر حجم. WebP يبقي الشفافية.</div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('compress', 18)} اضغط الصور</button>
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
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);

    let files = [];
    let fmt = 'same';

    const drop = dropZone({ accept: ACCEPT, multiple: true, title: 'اسحب الصور هنا أو اضغط للاختيار', hint: 'PNG، JPG، WebP، BMP — عدة صور معًا' });
    ws.querySelector('.drop-host').appendChild(drop);

    drop.addEventListener('files', async (e) => {
      const added = [];
      for (const f of e.detail) {
        if (!/^image\//.test(f.type)) { toast(`تخطّينا «${f.name}»: ليس صورة.`, 'err'); continue; }
        try {
          const { img } = await loadImage(f);
          f.meta = `${img.naturalWidth}×${img.naturalHeight}`;
          added.push(f);
        } catch (err) { toast(err.message, 'err'); }
      }
      if (!added.length) return;
      files = files.concat(added);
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
              <div class="f-meta"><span>${fmtBytes(f.size)}</span>${f.meta ? `<span>${f.meta}</span>` : ''}</div></div>
            <div class="f-actions"><button type="button" class="btn-icon danger" data-act="del" aria-label="إزالة">${icon('x', 15)}</button></div>
          </div>`);
        row.querySelector('[data-act="del"]').onclick = () => {
          files.splice(i, 1);
          renderList();
          if (!files.length) { outPanel.hidden = true; }
        };
        box.appendChild(row);
      });
      listHost.appendChild(box);
      opts.hidden = false;
    }

    q.oninput = () => { qv.textContent = `${q.value}٪`; };
    ws.querySelectorAll('#fmt button').forEach((b) => {
      b.onclick = () => {
        ws.querySelectorAll('#fmt button').forEach((x) => x.classList.remove('is-active'));
        b.classList.add('is-active');
        fmt = b.dataset.fmt;
      };
    });

    clear.onclick = () => {
      files = [];
      renderList();
      outPanel.hidden = true;
      opts.hidden = true;
      prog.hide();
    };

    go.onclick = async () => {
      if (!files.length) return;
      setBusy(go, true, 'جارٍ الضغط…');
      prog.show();
      outPanel.hidden = true;
      try {
        const results = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          prog.set(i, files.length, `الصورة ${i + 1} من ${files.length}`);
          const { img } = await loadImage(f);
          const src = img.src;
          let type = f.type && TYPES[EXTS[f.type]] ? f.type : 'image/jpeg';
          if (fmt !== 'same') type = TYPES[fmt];
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (type === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
          ctx.drawImage(img, 0, 0);
          const blob = await canvasToBlob(canvas, type, Number(q.value) / 100);
          results.push({ name: `${baseName(f.name)}-مضغوط.${EXTS[type] || 'jpg'}`, blob, before: f.size, after: blob.size });
          URL.revokeObjectURL(src);
        }
        prog.set(files.length, files.length, 'تم');
        showResults(results);
        toast('تم ضغط الصور.', 'ok');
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
      const save = before ? Math.round((1 - after / before) * 100) : 0;
      outPanel.hidden = false;
      ws.querySelector('#summary').innerHTML = `
        <span>الصور: <b>${results.length}</b></span>
        <span>قبل: <b>${fmtBytes(before)}</b></span>
        <span>بعد: <b>${fmtBytes(after)}</b></span>
        <span>التوفير: <b>${save > 0 ? save + '٪' : 'لا يوجد'}</b></span>`;
      const box = el('<div class="file-list"></div>');
      results.forEach((r) => {
        const pct = r.before ? Math.round((1 - r.after / r.before) * 100) : 0;
        const row = el(`
          <div class="frow">
            <span class="f-ico">${icon('check', 17)}</span>
            <div class="f-main"><div class="f-name">${r.name}</div>
              <div class="f-meta"><span>${fmtBytes(r.before)} ← ${fmtBytes(r.after)}</span><span>${pct > 0 ? 'أصغر بـ' + pct + '٪' : 'لم يصغر'}</span></div></div>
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
            downloadBlob(new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' }), 'صور-مضغوطة.zip');
          } catch (err) { toast(humanError(err), 'err'); }
        };
        bulk.appendChild(btn);
      }
    }
  },
};
