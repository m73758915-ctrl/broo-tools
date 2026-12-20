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
          <div class="panel-title" style="margin-top:22px"><span class="step">٢</span> حدّد المنطقة الباقية</div>
          <p class="panel-sub">اسحب مستطيلًا حول الجزء الذي تريد الاحتفاظ به. يُطبَّق على كل الصفحات بالنسبة نفسها.</p>
          <div class="crop-stage">
            <div class="crop-page" id="stage">
              <canvas id="pageCanvas"></canvas>
              <div class="crop-box" id="box" hidden></div>
              <div class="crop-note" id="note">اسحب لرسم مستطيل القص</div>
            </div>
          </div>
          <div class="kv" style="margin-top:12px">
            <span>من العرض: <b id="wPct">100%</b></span>
            <span>من الارتفاع: <b id="hPct">100%</b></span>
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('image', 18)} قص الصفحات</button>
            <button class="btn btn-ghost" id="resetBox">إعادة التحديد</button>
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
    const canvas = ws.querySelector('#pageCanvas');
    const box = ws.querySelector('#box');
    const note = ws.querySelector('#note');

    let file = null, pdfDoc = null;
    let rect = null;
    let dragging = false, start = null;

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    ws.querySelector('.drop-host').appendChild(drop);

    ws.querySelector('#reset').onclick = () => {
      file = null; pdfDoc = null; rect = null;
      infoHost.replaceChildren(); out.replaceChildren(); opts.hidden = true;
      drop.style.display = '';
    };
    ws.querySelector('#resetBox').onclick = () => { rect = null; paint(); go.disabled = true; note.hidden = false; };

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/\.pdf$/i.test(f.name) || !(await looksLikePdf(f))) { toast('هذا ليس ملف PDF صالحًا.', 'err'); return; }
      try {
        const pdfjs = await loadPdfJs();
        const data = new Uint8Array(await readArrayBuffer(f));
        pdfDoc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
        file = f;
        infoHost.replaceChildren(el(`
          <div class="kv" style="margin-top:12px">
            <span><b>${esc(f.name)}</b></span><span>الصفحات: <b>${fmtInt(pdfDoc.numPages)}</b></span><span>الحجم: <b>${fmtBytes(f.size)}</b></span>
          </div>`));
        opts.hidden = false;
        drop.style.display = 'none';
        await renderFirst();
      } catch (err) {
        infoHost.replaceChildren(errorBox(humanError(err)));
      }
    });

    async function renderFirst() {
      const page = await pdfDoc.getPage(1);
      const vp = page.getViewport({ scale: 1 });
      const maxW = Math.min(560, stage.parentElement.clientWidth || 560);
      const v2 = page.getViewport({ scale: maxW / vp.width });
      canvas.dir = 'ltr';
      canvas.width = Math.floor(v2.width);
      canvas.height = Math.floor(v2.height);
      const c = canvas.getContext('2d', { alpha: false });
      c.direction = 'ltr';
      c.fillStyle = '#fff';
      c.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: c, viewport: v2 }).promise;
      paint();
    }

    function frac(e) {
      const r = canvas.getBoundingClientRect();
      return {
        x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
        y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
      };
    }

    stage.addEventListener('pointerdown', (e) => {
      if (!pdfDoc) return;
      dragging = true;
      stage.setPointerCapture(e.pointerId);
      start = frac(e);
      rect = { x0: start.x, y0: start.y, x1: start.x, y1: start.y };
      paint();
    });
    stage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const p = frac(e);
      rect = { x0: Math.min(start.x, p.x), y0: Math.min(start.y, p.y), x1: Math.max(start.x, p.x), y1: Math.max(start.y, p.y) };
      paint();
    });
    stage.addEventListener('pointerup', () => {
      dragging = false;
      if (rect && (rect.x1 - rect.x0) > 0.03 && (rect.y1 - rect.y0) > 0.03) {
        go.disabled = false;
        note.hidden = true;
      } else {
        rect = null;
        paint();
        toast('المستطيل صغير جدًا — اسحب مساحة أكبر.', 'err');
      }
    });

    function paint() {
      const w = canvas.clientWidth || canvas.width;
      const h = canvas.clientHeight || canvas.height;
      if (!rect) {
        box.hidden = true;
        ws.querySelector('#wPct').textContent = '100%';
        ws.querySelector('#hPct').textContent = '100%';
        return;
      }
      box.hidden = false;
      box.style.left = rect.x0 * w + 'px';
      box.style.top = rect.y0 * h + 'px';
      box.style.width = (rect.x1 - rect.x0) * w + 'px';
      box.style.height = (rect.y1 - rect.y0) * h + 'px';
      ws.querySelector('#wPct').textContent = Math.round((rect.x1 - rect.x0) * 100) + '%';
      ws.querySelector('#hPct').textContent = Math.round((rect.y1 - rect.y0) * 100) + '%';
    }

    go.onclick = async () => {
      if (!file || !rect) return;
      out.replaceChildren();
      setBusy(go, true, 'جارٍ القص…');
      try {
        const { PDFDocument } = await loadPdfLib();
        const doc = await PDFDocument.load(await readArrayBuffer(file), { ignoreEncryption: true });
        doc.getPages().forEach((p) => {
          const { width: W, height: H } = p.getSize();
          const x = rect.x0 * W;
          const w = (rect.x1 - rect.x0) * W;
          const h = (rect.y1 - rect.y0) * H;
          const y = H - rect.y1 * H;
          p.setCropBox(x, y, w, h);
        });
        const bytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = `${baseName(file.name)}-مقصوص.pdf`;
        const boxEl = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الملف جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats">
              <span>الصفحات: <b>${fmtInt(doc.getPageCount())}</b></span>
              <span>المنطقة: <b>${Math.round((rect.x1 - rect.x0) * 100)}% × ${Math.round((rect.y1 - rect.y0) * 100)}%</b></span>
              <span>الحجم: <b>${fmtBytes(blob.size)}</b></span>
            </div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
          </div>`);
        boxEl.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(boxEl);
        toast('تم القص.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
      }
    };
  },
};
