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

export default {
  mount(ws) {
    addAll(ws, `
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر الصور</div>
        <div class="drop-host"></div>
        <div class="list-host"></div>
      </section>
      <section class="panel opts" hidden>
        <div class="panel-title"><span class="step">٢</span> المقاس الجديد</div>
        <div class="field">
          <label>طريقة التغيير</label>
          <div class="seg" id="mode">
            <button data-mode="w" class="is-active">بالعرض</button>
            <button data-mode="h">بالطول</button>
            <button data-mode="wh">أبعاد محددة</button>
            <button data-mode="pct">نسبة مئوية</button>
          </div>
          <div class="hint" id="mode-hint"></div>
        </div>
        <div class="row-2" id="px-row">
          <div class="field" id="w-field">
            <label for="w">العرض (بكسل)</label>
            <input type="number" id="w" min="1" max="12000" step="1" value="1280" inputmode="numeric">
          </div>
          <div class="field" id="h-field">
            <label for="h">الطول (بكسل)</label>
            <input type="number" id="h" min="1" max="12000" step="1" value="720" inputmode="numeric">
          </div>
        </div>
        <div class="field" id="pct-field" hidden>
          <label for="pct">النسبة من المقاس الأصلي</label>
          <input type="number" id="pct" min="1" max="400" step="1" value="50" inputmode="numeric">
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('imgStack', 18)} تغيير المقاس</button>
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
    const wIn = ws.querySelector('#w');
    const hIn = ws.querySelector('#h');
    const pctIn = ws.querySelector('#pct');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);

    let files = [];
    let mode = 'w';

    const drop = dropZone({ accept: ACCEPT, multiple: true, title: 'اسحب الصور هنا أو اضغط للاختيار', hint: 'PNG، JPG، WebP' });
    ws.querySelector('.drop-host').appendChild(drop);

    drop.addEventListener('files', async (e) => {
      for (const f of e.detail) {
        if (!/^image\//.test(f.type)) { toast(`تخطّينا «${f.name}»: ليس صورة.`, 'err'); continue; }
        try {
          const { img, url } = await loadImage(f);
          URL.revokeObjectURL(url);
          f.meta = `${img.naturalWidth}×${img.naturalHeight}`;
          f.w = img.naturalWidth;
          f.h = img.naturalHeight;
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
      if (files[0]) { wIn.value = files[0].w; hIn.value = files[0].h; }
    }

    function syncMode() {
      ws.querySelector('#px-row').hidden = mode === 'pct';
      ws.querySelector('#w-field').hidden = mode === 'h';
      ws.querySelector('#h-field').hidden = mode === 'w';
      ws.querySelector('#pct-field').hidden = mode !== 'pct';
      ws.querySelector('#mode-hint').textContent =
        mode === 'w' ? 'تُحسب الأطوال تلقائيًا لكل صورة بنسبتها الأصلية.'
        : mode === 'h' ? 'تُحسب العروض تلقائيًا لكل صورة بنسبتها الأصلية.'
        : mode === 'wh' ? 'الأبعاد تُطبّق كما هي؛ إن لم تناسب النسبة الأصلية فقد تمتد الصورة.'
        : 'نسبة من المقاس الأصلي لكل صورة: ٥٠٪ تعني نصف العرض والطول.';
    }
    ws.querySelectorAll('#mode button').forEach((b) => {
      b.onclick = () => {
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.remove('is-active'));
        b.classList.add('is-active');
        mode = b.dataset.mode;
        syncMode();
      };
    });
    clear.onclick = () => { files = []; renderList(); outPanel.hidden = true; prog.hide(); };

    function targetSize(f) {
      const num = (v) => Math.round(Number(normalizeDigits(v)));
      if (mode === 'pct') {
        const p = num(pctIn.value);
        if (!p || p < 1 || p > 400) throw new Error('اكتب نسبة بين ١ و٤٠٠.');
        return { w: Math.max(1, Math.round(f.w * p / 100)), h: Math.max(1, Math.round(f.h * p / 100)) };
      }
      if (mode === 'w') {
        const w = num(wIn.value);
        if (!w || w < 1 || w > 12000) throw new Error('اكتب عرضًا بين ١ و١٢٠٠٠ بكسل.');
        return { w, h: Math.max(1, Math.round(f.h * (w / f.w))) };
      }
      if (mode === 'h') {
        const h = num(hIn.value);
        if (!h || h < 1 || h > 12000) throw new Error('اكتب طولًا بين ١ و١٢٠٠٠ بكسل.');
        return { w: Math.max(1, Math.round(f.w * (h / f.h))), h };
      }
      const w = num(wIn.value), h = num(hIn.value);
      if (!w || !h || w < 1 || h < 1 || w > 12000 || h > 12000) throw new Error('اكتب عرضًا وطولًا بين ١ و١٢٠٠٠ بكسل.');
      return { w, h };
    }

    go.onclick = async () => {
      if (!files.length) return;
      outPanel.hidden = true;
      setBusy(go, true, 'جارٍ التغيير…');
      prog.show();
      try {
        const results = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          prog.set(i, files.length, `الصورة ${i + 1} من ${files.length}`);
          const { img, url } = await loadImage(f);
          const { w, h } = targetSize(f);
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          const type = ['image/png', 'image/jpeg', 'image/webp'].includes(f.type) ? f.type : 'image/png';
          if (type === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
          ctx.drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(url);
          const blob = await canvasToBlob(canvas, type, 0.92);
          results.push({ name: `${baseName(f.name)}-${w}x${h}.${EXTS[type]}`, blob, w, h, ow: f.w, oh: f.h });
        }
        prog.set(files.length, files.length, 'تم');
        showResults(results);
        toast('تم تغيير المقاس.', 'ok');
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
              <div class="f-meta"><span>${r.ow}×${r.oh} ← ${r.w}×${r.h}</span><span>${fmtBytes(r.blob.size)}</span></div></div>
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
            downloadBlob(new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' }), 'صور-بمقاس-جديد.zip');
          } catch (err) { toast(humanError(err), 'err'); }
        };
        bulk.appendChild(btn);
      }
    }
    syncMode();
  },
};
