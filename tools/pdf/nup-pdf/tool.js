import { loadPdfLib, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, fmtInt, downloadBlob, toast, setBusy, progressBar, errorBox } from '/js/core/ui.js';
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
            <label>عدد الصفحات في الورقة</label>
            <div class="seg" id="per">
              <button data-per="2" class="is-active">صفحتان</button>
              <button data-per="4">أربع صفحات</button>
            </div>
            <span class="hint">الورقة A4، والصفحات تُرتَّب من اليمين إلى اليسار كما في القراءة العربية.</span>
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('layers', 18)} إنشاء الملف</button>
            <button class="btn btn-ghost" id="reset">ملف آخر</button>
          </div>
          <div class="prog-host"></div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const infoHost = ws.querySelector('.info-host');
    const opts = ws.querySelector('.opts');
    const go = ws.querySelector('#go');
    const out = ws.querySelector('.out-host');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);
    let file = null, total = 0, per = 2;

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    ws.querySelector('.drop-host').appendChild(drop);

    ws.querySelectorAll('#per button').forEach((b) => {
      b.onclick = () => { per = Number(b.dataset.per); ws.querySelectorAll('#per button').forEach((x) => x.classList.toggle('is-active', x === b)); };
    });
    ws.querySelector('#reset').onclick = () => {
      file = null; total = 0;
      infoHost.replaceChildren(); out.replaceChildren(); opts.hidden = true; prog.hide(); drop.style.display = '';
    };

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/\.pdf$/i.test(f.name) || !(await looksLikePdf(f))) { toast('هذا ليس ملف PDF صالحًا.', 'err'); return; }
      try {
        const { PDFDocument } = await loadPdfLib();
        const doc = await PDFDocument.load(await readArrayBuffer(f), { ignoreEncryption: true });
        file = f; total = doc.getPageCount();
        infoHost.replaceChildren(el(`
          <div class="kv" style="margin-top:12px">
            <span><b>${f.name}</b></span><span>الصفحات: <b>${fmtInt(total)}</b></span><span>الحجم: <b>${fmtBytes(f.size)}</b></span>
          </div>`));
        opts.hidden = false; go.disabled = false; drop.style.display = 'none';
      } catch (err) { infoHost.replaceChildren(errorBox(humanError(err))); }
    });

    go.onclick = async () => {
      if (!file) return;
      out.replaceChildren();
      setBusy(go, true, 'جارٍ الإنشاء…');
      prog.show();
      try {
        const { PDFDocument } = await loadPdfLib();
        const src = await PDFDocument.load(await readArrayBuffer(file), { ignoreEncryption: true });
        const dst = await PDFDocument.create();
        const emb = await dst.embedPages(src.getPages());
        const cols = 2;
        const rows = per === 4 ? 2 : 1;
        const sheet = per === 4 ? [595.28, 841.89] : [841.89, 595.28];
        const margin = 18, gap = 12;
        const cw = (sheet[0] - 2 * margin - (cols - 1) * gap) / cols;
        const ch = (sheet[1] - 2 * margin - (rows - 1) * gap) / rows;

        for (let i = 0; i < emb.length; i += per) {
          prog.set(i, emb.length, `ورقة ${Math.floor(i / per) + 1}`);
          const page = dst.addPage(sheet);
          for (let j = 0; j < per && i + j < emb.length; j++) {
            const e = emb[i + j];
            const col = j % cols;
            const row = Math.floor(j / cols);
            const x0 = margin + (cols - 1 - col) * (cw + gap);
            const y0 = sheet[1] - margin - ch - row * (ch + gap);
            const k = Math.min(cw / e.width, ch / e.height);
            const w = e.width * k, h = e.height * k;
            page.drawPage(e, { x: x0 + (cw - w) / 2, y: y0 + (ch - h) / 2, width: w, height: h });
          }
        }

        const bytes = await dst.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = `${baseName(file.name)}-${per}-في-ورقة.pdf`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الملف جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats">
              <span>أوراق: <b>${fmtInt(dst.getPageCount())}</b></span>
              <span>بدل: <b>${fmtInt(total)}</b></span>
              <span>الحجم: <b>${fmtBytes(blob.size)}</b></span>
            </div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(box);
        toast('تم إنشاء الملف.', 'ok');
      } catch (err) { out.replaceChildren(errorBox(humanError(err))); }
      finally { setBusy(go, false); prog.hide(); }
    };
  },
};
