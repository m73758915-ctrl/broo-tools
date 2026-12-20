import { loadPdfLib, loadPdfJs, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, fmtInt, downloadBlob, toast, setBusy, errorBox, esc } from '/js/core/ui.js';
import { dropZone, looksLikePdf, readArrayBuffer, baseName } from '/js/core/files.js';

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر ملف PDF</div>
        <div class="drop-host"></div>
        <div class="info-host"></div>

        <div class="opts" hidden>
          <div class="panel-title" style="margin-top:22px"><span class="step">٢</span> توقيعك</div>
          <div class="seg" id="sigMode">
            <button data-mode="draw" class="is-active">ارسم بإصبعك</button>
            <button data-mode="upload">ارفع صورة</button>
          </div>
          <div id="drawBox" style="margin-top:14px">
            <canvas id="pad" width="640" height="220" style="width:100%;height:auto;background:rgba(255,255,255,.96);border-radius:12px;touch-action:none;cursor:crosshair"></canvas>
            <div class="actions" style="margin-top:8px">
              <button class="btn btn-ghost btn-sm" id="clearPad">مسح الرسم</button>
              <span class="hint dim">ارسم توقيعك في المستطيل الأبيض.</span>
            </div>
          </div>
          <div id="upBox" style="margin-top:14px" hidden>
            <div class="up-host"></div>
          </div>

          <div class="panel-title" style="margin-top:22px"><span class="step">٣</span> ضعه على الصفحة</div>
          <p class="panel-sub">اضغط على مكان التوقيع في المعاينة. يمكنك تكبيره أو تصغيره بشريط الحجم.</p>
          <div class="sign-stage">
            <div class="sign-page" id="stage">
              <canvas id="pageCanvas"></canvas>
              <div class="sign-hint" id="stageHint">اضغط لتحديد مكان التوقيع</div>
            </div>
          </div>
          <div class="actions" style="margin-top:12px">
            <button class="btn-icon" id="prevPage" title="الصفحة السابقة">${icon('chevronStart', 15)}</button>
            <span class="dim" id="pageLabel">1 / 1</span>
            <button class="btn-icon" id="nextPage" title="الصفحة التالية">${icon('chevronEnd', 15)}</button>
            <span class="spacer"></span>
            <label class="dim" style="font-size:13px">الحجم: <b id="sizeVal">30%</b></label>
            <input type="range" id="size" min="8" max="70" value="30" style="max-width:160px;accent-color:#35e6c4">
          </div>
          <div class="field" style="margin-top:6px">
            <label>النطاق</label>
            <div class="seg" id="scope">
              <button data-scope="page" class="is-active">هذه الصفحة فقط</button>
              <button data-scope="all">كل الصفحات (نفس الموضع)</button>
            </div>
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('download', 18)} إضافة التوقيع وتنزيل الملف</button>
            <button class="btn btn-ghost" id="reset">ملف آخر</button>
          </div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const infoHost = ws.querySelector('.info-host');
    const opts = ws.querySelector('.opts');
    const go = ws.querySelector('#go');
    const out = ws.querySelector('.out-host');
    const stage = ws.querySelector('#stage');
    const pageCanvas = ws.querySelector('#pageCanvas');
    const stageHint = ws.querySelector('#stageHint');
    const pad = ws.querySelector('#pad');

    let file = null, pdfDoc = null, pageNum = 1;
    let sigBytes = null, sigImg = null;
    let relX = 0.5, relY = 0.8, widthPct = 0.3, scope = 'page';
    let overlay = null;

    // ---------- 1) الملف ----------
    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    ws.querySelector('.drop-host').appendChild(drop);

    ws.querySelector('#reset').onclick = () => {
      file = null; pdfDoc = null; pageNum = 1; sigBytes = null; sigImg = null;
      infoHost.replaceChildren(); out.replaceChildren(); opts.hidden = true;
      drop.style.display = '';
    };

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/\.pdf$/i.test(f.name) || !(await looksLikePdf(f))) { toast('هذا ليس ملف PDF صالحًا.', 'err'); return; }
      try {
        const pdfjs = await loadPdfJs();
        const data = new Uint8Array(await readArrayBuffer(f));
        pdfDoc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
        file = f; pageNum = 1;
        infoHost.replaceChildren(el(`
          <div class="kv" style="margin-top:12px">
            <span><b>${esc(f.name)}</b></span><span>الصفحات: <b>${fmtInt(pdfDoc.numPages)}</b></span><span>الحجم: <b>${fmtBytes(f.size)}</b></span>
          </div>`));
        opts.hidden = false;
        drop.style.display = 'none';
        await renderPage();
      } catch (err) {
        infoHost.replaceChildren(errorBox(humanError(err)));
      }
    });

    // ---------- 2) التوقيع ----------
    ws.querySelectorAll('#sigMode button').forEach((b) => {
      b.onclick = () => {
        const mode = b.dataset.mode;
        ws.querySelectorAll('#sigMode button').forEach((x) => x.classList.toggle('is-active', x === b));
        ws.querySelector('#drawBox').hidden = mode !== 'draw';
        ws.querySelector('#upBox').hidden = mode !== 'upload';
      };
    });

    // لوح الرسم
    const ctx = pad.getContext('2d');
    let drawing = false, hasInk = false;
    const pos = (e) => {
      const r = pad.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (pad.width / r.width), y: (e.clientY - r.top) * (pad.height / r.height) };
    };
    pad.addEventListener('pointerdown', (e) => {
      drawing = true; pad.setPointerCapture(e.pointerId);
      const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y);
    });
    pad.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = pos(e);
      ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0a1a16';
      ctx.lineTo(p.x, p.y); ctx.stroke();
      hasInk = true;
    });
    pad.addEventListener('pointerup', () => { drawing = false; if (hasInk) useDrawn(); });
    ws.querySelector('#clearPad').onclick = () => {
      ctx.clearRect(0, 0, pad.width, pad.height); hasInk = false;
      sigBytes = null; sigImg = null; updateOverlay();
    };

    async function useDrawn() {
      const blob = await new Promise((r) => pad.toBlob(r, 'image/png'));
      setSignature(new Uint8Array(await blob.arrayBuffer()), URL.createObjectURL(blob));
    }

    const upDrop = dropZone({ accept: 'image/png,image/jpeg,.png,.jpg,.jpeg', title: 'ارفع صورة التوقيع (PNG بخلفية شفافة أفضل)', hint: 'PNG أو JPG' });
    ws.querySelector('.up-host').appendChild(upDrop);
    upDrop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      try {
        const buf = new Uint8Array(await readArrayBuffer(f));
        if (/png$/i.test(f.type) || /\.png$/i.test(f.name)) {
          setSignature(buf, URL.createObjectURL(f));
        } else {
          const bmp = await createImageBitmap(f);
          const c = document.createElement('canvas');
          c.width = bmp.width; c.height = bmp.height;
          c.getContext('2d').drawImage(bmp, 0, 0);
          const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
          setSignature(new Uint8Array(await blob.arrayBuffer()), URL.createObjectURL(blob));
        }
      } catch (err) { toast(humanError(err), 'err'); }
    });

    function setSignature(bytes, url) {
      sigBytes = bytes;
      sigImg = new Image();
      sigImg.onload = () => { updateOverlay(); go.disabled = false; };
      sigImg.src = url;
    }

    // ---------- 3) الموضع ----------
    async function renderPage() {
      if (!pdfDoc) return;
      const page = await pdfDoc.getPage(pageNum);
      const vp = page.getViewport({ scale: 1 });
      const maxW = Math.min(560, stage.parentElement.clientWidth || 560);
      const scale = maxW / vp.width;
      const v2 = page.getViewport({ scale });
      pageCanvas.dir = 'ltr';
      pageCanvas.width = Math.floor(v2.width);
      pageCanvas.height = Math.floor(v2.height);
      const c = pageCanvas.getContext('2d', { alpha: false });
      c.direction = 'ltr';
      c.fillStyle = '#fff';
      c.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      await page.render({ canvasContext: c, viewport: v2 }).promise;
      ws.querySelector('#pageLabel').textContent = pageNum + ' / ' + pdfDoc.numPages;
      ws.querySelector('#prevPage').disabled = pageNum <= 1;
      ws.querySelector('#nextPage').disabled = pageNum >= pdfDoc.numPages;
      updateOverlay();
    }

    function updateOverlay() {
      const w = pageCanvas.clientWidth || pageCanvas.width;
      const h = pageCanvas.clientHeight || pageCanvas.height;
      if (!sigImg) { if (overlay) overlay.remove(); overlay = null; return; }
      if (!overlay) {
        overlay = el('<img class="sign-overlay" alt="معاينة التوقيع">');
        stage.appendChild(overlay);
      }
      overlay.src = sigImg.src;
      const sw = w * widthPct;
      const sh = sw * (sigImg.naturalHeight / sigImg.naturalWidth || 0.3);
      overlay.style.width = sw + 'px';
      overlay.style.height = sh + 'px';
      overlay.style.left = relX * w - sw / 2 + 'px';
      overlay.style.top = relY * h - sh / 2 + 'px';
      stageHint.hidden = true;
    }

    stage.addEventListener('pointerdown', (e) => {
      if (!sigImg) { toast('ارسم توقيعك أولًا.', 'err'); return; }
      const r = pageCanvas.getBoundingClientRect();
      relX = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      relY = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      updateOverlay();
    });

    ws.querySelector('#prevPage').onclick = async () => { if (pageNum > 1) { pageNum--; await renderPage(); } };
    ws.querySelector('#nextPage').onclick = async () => { if (pdfDoc && pageNum < pdfDoc.numPages) { pageNum++; await renderPage(); } };
    const sizeInput = ws.querySelector('#size');
    sizeInput.addEventListener('input', () => {
      widthPct = Number(sizeInput.value) / 100;
      ws.querySelector('#sizeVal').textContent = sizeInput.value + '%';
      updateOverlay();
    });
    ws.querySelectorAll('#scope button').forEach((b) => {
      b.onclick = () => { scope = b.dataset.scope; ws.querySelectorAll('#scope button').forEach((x) => x.classList.toggle('is-active', x === b)); };
    });
    window.addEventListener('resize', () => { if (sigImg) updateOverlay(); });

    // ---------- التنفيذ ----------
    go.onclick = async () => {
      if (!file || !sigBytes) return;
      out.replaceChildren();
      setBusy(go, true, 'جارٍ الإضافة…');
      try {
        const { PDFDocument } = await loadPdfLib();
        const doc = await PDFDocument.load(await readArrayBuffer(file), { ignoreEncryption: true });
        const png = await doc.embedPng(sigBytes);
        const pages = doc.getPages();
        const targets = scope === 'all' ? pages : [pages[pageNum - 1]];
        targets.forEach((p) => {
          const { width: W, height: H } = p.getSize();
          const w = W * widthPct;
          const h = w * (png.height / png.width);
          let x = relX * W - w / 2;
          let y = (1 - relY) * H - h / 2;
          x = Math.max(0, Math.min(W - w, x));
          y = Math.max(0, Math.min(H - h, y));
          p.drawImage(png, { x, y, width: w, height: h });
        });
        const bytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = `${baseName(file.name)}-موقّع.pdf`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الملف جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats">
              <span>الصفحات: <b>${fmtInt(pages.length)}</b></span>
              <span>موضع التوقيع: <b>${scope === 'all' ? 'كل الصفحات' : 'الصفحة ' + pageNum}</b></span>
              <span>الحجم: <b>${fmtBytes(blob.size)}</b></span>
            </div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(box);
        toast('تمت إضافة التوقيع.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
      }
    };
  },
};
