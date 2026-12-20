import { loadPdfLib, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, fmtInt, downloadBlob, toast, setBusy, errorBox } from '/js/core/ui.js';
import { dropZone, looksLikePdf, readArrayBuffer, baseName } from '/js/core/files.js';

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر ملف PDF</div>
        <div class="drop-host"></div>
        <div class="info-host"></div>
        <div class="opts" hidden>
          <div class="field">
            <label>زاوية التدوير</label>
            <div class="seg" id="angle">
              <button data-angle="90" class="is-active">٩٠° يمينًا</button>
              <button data-angle="180">١٨٠°</button>
              <button data-angle="270">٩٠° يسارًا</button>
            </div>
            <span class="hint">تُدوّر كل الصفحات معًا. لتدوير صفحات محددة استخدم أداة «ترتيب وتدوير الصفحات».</span>
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('rotate', 18)} تدوير الملف</button>
            <button class="btn btn-ghost" id="reset">ملف آخر</button>
          </div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const infoHost = ws.querySelector('.info-host');
    const opts = ws.querySelector('.opts');
    const go = ws.querySelector('#go');
    const out = ws.querySelector('.out-host');
    let file = null, angle = 90;

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    ws.querySelector('.drop-host').appendChild(drop);

    ws.querySelectorAll('#angle button').forEach((b) => {
      b.onclick = () => {
        angle = Number(b.dataset.angle);
        ws.querySelectorAll('#angle button').forEach((x) => x.classList.toggle('is-active', x === b));
      };
    });

    ws.querySelector('#reset').onclick = () => {
      file = null;
      infoHost.replaceChildren(); out.replaceChildren(); opts.hidden = true;
      drop.style.display = '';
    };

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/\.pdf$/i.test(f.name) || !(await looksLikePdf(f))) { toast('هذا ليس ملف PDF صالحًا.', 'err'); return; }
      try {
        const { PDFDocument } = await loadPdfLib();
        const doc = await PDFDocument.load(await readArrayBuffer(f), { ignoreEncryption: true });
        file = f;
        infoHost.replaceChildren(el(`
          <div class="kv" style="margin-top:12px">
            <span><b>${f.name}</b></span><span>الصفحات: <b>${fmtInt(doc.getPageCount())}</b></span><span>الحجم: <b>${fmtBytes(f.size)}</b></span>
          </div>`));
        opts.hidden = false;
        go.disabled = false;
        drop.style.display = 'none';
      } catch (err) {
        infoHost.replaceChildren(errorBox(humanError(err)));
      }
    });

    go.onclick = async () => {
      if (!file) return;
      out.replaceChildren();
      setBusy(go, true, 'جارٍ التدوير…');
      try {
        const { PDFDocument, degrees } = await loadPdfLib();
        const doc = await PDFDocument.load(await readArrayBuffer(file), { ignoreEncryption: true });
        doc.getPages().forEach((p) => {
          const base = p.getRotation().angle || 0;
          p.setRotation(degrees((((base + angle) % 360) + 360) % 360));
        });
        const bytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = `${baseName(file.name)}-مدوّر.pdf`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الملف جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>الصفحات: <b>${fmtInt(doc.getPageCount())}</b></span><span>الحجم: <b>${fmtBytes(blob.size)}</b></span></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(box);
        toast('تم التدوير.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
      }
    };
  },
};
