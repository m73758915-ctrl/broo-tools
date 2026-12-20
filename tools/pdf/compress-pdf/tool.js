import { loadPdfLib, loadPdfJs, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, fmtInt, downloadBlob, toast, setBusy, progressBar, errorBox, noticeBox } from '/js/core/ui.js';
import { dropZone, looksLikePdf, readArrayBuffer, baseName } from '/js/core/files.js';

const LEVELS = {
  low: { scale: 1.0, q: 0.45, label: 'أصغر حجم' },
  mid: { scale: 1.5, q: 0.68, label: 'متوازن' },
  high: { scale: 2.0, q: 0.85, label: 'أعلى جودة' },
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر ملف PDF</div>
        <div class="drop-host"></div>
        <div class="info-host"></div>
        <div class="opts" hidden>
          <div class="field" style="margin-top:20px">
            <label>مستوى الضغط</label>
            <div class="seg" id="level">
              <button data-level="low">أصغر حجم</button>
              <button data-level="mid" class="is-active">متوازن</button>
              <button data-level="high">أعلى جودة</button>
            </div>
            <span class="hint">الضغط يعيد بناء الصفحات كصور بجودة تختارها. مناسب للملفات الممسوحة ضوئيًا والصور.</span>
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('compress', 18)} ضغط الملف</button>
            <button class="btn btn-ghost" id="reset">ملف آخر</button>
          </div>
          <div class="prog-host"></div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const dropHost = ws.querySelector('.drop-host');
    const infoHost = ws.querySelector('.info-host');
    const opts = ws.querySelector('.opts');
    const go = ws.querySelector('#go');
    const out = ws.querySelector('.out-host');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);

    let file = null, level = 'mid';

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    dropHost.appendChild(drop);

    ws.querySelectorAll('#level button').forEach((b) => {
      b.onclick = () => {
        level = b.dataset.level;
        ws.querySelectorAll('#level button').forEach((x) => x.classList.toggle('is-active', x === b));
      };
    });

    ws.querySelector('#reset').onclick = () => {
      file = null;
      infoHost.replaceChildren();
      out.replaceChildren();
      opts.hidden = true;
      prog.hide();
      drop.style.display = '';
    };

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/\.pdf$/i.test(f.name) || !(await looksLikePdf(f))) { toast('هذا ليس ملف PDF صالحًا.', 'err'); return; }
      file = f;
      out.replaceChildren();
      infoHost.replaceChildren(el(`
        <div class="kv" style="margin-top:12px">
          <span><b>${f.name}</b></span>
          <span>الحجم الحالي: <b>${fmtBytes(f.size)}</b></span>
        </div>`));
      opts.hidden = false;
        go.disabled = false;
      drop.style.display = 'none';
    });

    go.onclick = async () => {
      if (!file) return;
      out.replaceChildren();
      setBusy(go, true, 'جارٍ الضغط…');
      prog.show();
      const cfg = LEVELS[level];
      try {
        const pdfjs = await loadPdfJs();
        const { PDFDocument } = await loadPdfLib();
        const data = new Uint8Array(await readArrayBuffer(file));
        const src = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
        const dst = await PDFDocument.create();

        for (let p = 1; p <= src.numPages; p++) {
          prog.set(p - 1, src.numPages, `الصفحة ${p} من ${src.numPages}`);
          const page = await src.getPage(p);
          const vp = page.getViewport({ scale: cfg.scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(vp.width));
          canvas.height = Math.max(1, Math.floor(vp.height));
          const ctx = canvas.getContext('2d', { alpha: false });
          ctx.direction = 'ltr';
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', cfg.q));
          if (!blob) throw new Error('تعذّر تجهيز الصفحة رقم ' + p);
          const jpg = await dst.embedJpg(new Uint8Array(await blob.arrayBuffer()));
          const base = page.getViewport({ scale: 1 });
          const outPage = dst.addPage([base.width, base.height]);
          outPage.drawImage(jpg, { x: 0, y: 0, width: base.width, height: base.height });
          page.cleanup();
          canvas.width = 0; canvas.height = 0;
        }
        await src.destroy();

        prog.set(src.numPages, src.numPages, 'حفظ الملف');
        const bytes = await dst.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = `${baseName(file.name)}-مضغوط.pdf`;
        const saved = file.size - blob.size;
        const pct = file.size ? Math.round((saved / file.size) * 100) : 0;

        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الملف جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats">
              <span>قبل: <b>${fmtBytes(file.size)}</b></span>
              <span>بعد: <b>${fmtBytes(blob.size)}</b></span>
              <span>${pct > 0 ? `وفّرت <b>${fmtInt(pct)}%</b>` : `<b>لم ينقص الحجم</b>`}</span>
            </div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(box);
        if (pct <= 0) {
          out.appendChild(noticeBox('الملف الأصلي مضغوط أصلًا، فلم ينقص حجمه بهذا المستوى. جرّب «أصغر حجم»، أو استخدم الملف الأصلي كما هو.'));
        }
        toast('تم الضغط.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        prog.hide();
      }
    };
  },
};
