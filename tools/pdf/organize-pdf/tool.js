import { loadPdfLib, loadPdfJs, humanError } from '/js/core/libs.js';
import { el, icon, fmtInt, downloadBlob, toast, setBusy, errorBox, esc } from '/js/core/ui.js';
import { dropZone, looksLikePdf, readArrayBuffer, baseName } from '/js/core/files.js';

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر ملف PDF</div>
        <div class="drop-host"></div>
        <div class="info-host"></div>
        <div class="opts" hidden>
          <div class="panel-title" style="margin-top:22px"><span class="step">٢</span> رتّب الصفحات</div>
          <p class="panel-sub">دوّر أي صفحة، قدّمها أو أخّرها، أو احذفها. الصفحات المحذوفة لا تدخل الملف النهائي.</p>
          <div class="thumbs" id="thumbs"></div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('download', 18)} تصدير الملف</button>
            <button class="btn btn-ghost" id="undo">استعادة الترتيب</button>
            <button class="btn btn-ghost" id="reset">ملف آخر</button>
          </div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const dropHost = ws.querySelector('.drop-host');
    const infoHost = ws.querySelector('.info-host');
    const opts = ws.querySelector('.opts');
    const thumbs = ws.querySelector('#thumbs');
    const go = ws.querySelector('#go');
    const out = ws.querySelector('.out-host');

    let file = null;
    let pages = []; // {index, rotation, deleted}
    let pdfDoc = null;

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    dropHost.appendChild(drop);

    function reset() {
      file = null; pages = []; pdfDoc = null;
      infoHost.replaceChildren();
      thumbs.replaceChildren();
      out.replaceChildren();
      opts.hidden = true;
      drop.style.display = '';
    }
    ws.querySelector('#reset').onclick = reset;
    ws.querySelector('#undo').onclick = () => {
      pages.forEach((p) => { p.rotation = 0; p.deleted = false; });
      renderThumbs();
    };

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/\.pdf$/i.test(f.name) || !(await looksLikePdf(f))) { toast('هذا ليس ملف PDF صالحًا.', 'err'); return; }
      out.replaceChildren();
      infoHost.replaceChildren(el('<div class="kv" style="margin-top:12px"><span>جارٍ تجهيز المصغّرات…</span></div>'));
      try {
        const pdfjs = await loadPdfJs();
        const data = new Uint8Array(await readArrayBuffer(f));
        pdfDoc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
        file = f;
        pages = Array.from({ length: pdfDoc.numPages }, (_, i) => ({ index: i, rotation: 0, deleted: false }));
        infoHost.replaceChildren(el(`
          <div class="kv" style="margin-top:12px">
            <span><b>${esc(f.name)}</b></span>
            <span>الصفحات: <b>${fmtInt(pdfDoc.numPages)}</b></span>
          </div>`));
        opts.hidden = false;
        go.disabled = false;
        drop.style.display = 'none';
        await renderThumbs();
      } catch (err) {
        infoHost.replaceChildren(errorBox(humanError(err)));
      }
    });

    async function renderThumbs() {
      thumbs.replaceChildren();
      for (let i = 0; i < pages.length; i++) {
        const p = pages[i];
        const card = el(`
          <div class="thumb ${p.deleted ? 'is-deleted' : ''}" data-i="${i}">
            <div class="t-canvas"><div class="skeleton" style="width:60%;height:8px"></div></div>
            <div class="t-bar">
              <span class="t-num">${i + 1}</span>
              <button class="btn-icon" data-act="rot" title="تدوير ٩٠°" aria-label="تدوير">${icon('rotate', 14)}</button>
              <button class="btn-icon" data-act="prev" title="تقديم" aria-label="تقديم" ${i === 0 ? 'disabled' : ''}>${icon('chevronEnd', 14)}</button>
              <button class="btn-icon" data-act="next" title="تأخير" aria-label="تأخير" ${i === pages.length - 1 ? 'disabled' : ''}>${icon('chevronStart', 14)}</button>
              <button class="btn-icon danger" data-act="del" title="${p.deleted ? 'إرجاع' : 'حذف'}" aria-label="حذف">${icon(p.deleted ? 'check' : 'trash', 14)}</button>
            </div>
          </div>`);
        thumbs.appendChild(card);

        card.querySelector('[data-act="rot"]').onclick = () => { p.rotation = (p.rotation + 90) % 360; paint(card, p); };
        card.querySelector('[data-act="del"]').onclick = () => { p.deleted = !p.deleted; renderThumbs(); };
        card.querySelector('[data-act="prev"]').onclick = () => { [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]]; renderThumbs(); };
        card.querySelector('[data-act="next"]').onclick = () => { [pages[i + 1], pages[i]] = [pages[i], pages[i + 1]]; renderThumbs(); };

        // ارسم الصفحة
        try {
          const page = await pdfDoc.getPage(p.index + 1);
          const base = page.getViewport({ scale: 1 });
          const scale = 200 / base.width;
          const vp = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.dir = 'ltr';
      canvas.width = Math.floor(vp.width);
          canvas.height = Math.floor(vp.height);
          const ctx = canvas.getContext('2d', { alpha: false });
          ctx.direction = 'ltr';
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          const host = card.querySelector('.t-canvas');
          if (!host) continue;
          host.replaceChildren(canvas);
          paint(card, p);
        } catch (_) { /* صفحة تعذّرت معاينتها */ }
      }
    }

    function paint(card, p) {
      const c = card.querySelector('canvas');
      if (c) c.style.transform = `rotate(${p.rotation}deg)`;
    }

    go.onclick = async () => {
      const keep = pages.filter((p) => !p.deleted);
      if (!keep.length) { toast('لا توجد صفحات للتصدير.', 'err'); return; }
      out.replaceChildren();
      setBusy(go, true, 'جارٍ التصدير…');
      try {
        const { PDFDocument, degrees } = await loadPdfLib();
        const src = await PDFDocument.load(await readArrayBuffer(file), { ignoreEncryption: true });
        const dst = await PDFDocument.create();
        const copied = await dst.copyPages(src, keep.map((p) => p.index));
        copied.forEach((pg, i) => {
          const base = pg.getRotation().angle || 0;
          pg.setRotation(degrees((((base + keep[i].rotation) % 360) + 360) % 360));
          dst.addPage(pg);
        });
        const bytes = await dst.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = `${baseName(file.name)}-مرتّب.pdf`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الملف جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>الصفحات: <b>${fmtInt(keep.length)}</b></span><span>الحجم: <b>${(blob.size / 1024).toFixed(0)} كيلوبايت</b></span></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(box);
        toast('تم تصدير الملف.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
      }
    };
  },
};
