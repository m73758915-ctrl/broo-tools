import { loadPdfLib, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, downloadBlob, toast, setBusy, progressBar, errorBox, fmtInt } from '/js/core/ui.js';
import { dropZone, createFileList, looksLikePdf, readArrayBuffer } from '/js/core/files.js';

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر ملفات PDF</div>
        <div class="drop-host"></div>
        <div class="list-host"></div>
        <div class="actions">
          <button class="btn btn-primary" id="go" disabled>${icon('merge', 18)} دمج الملفات</button>
          <button class="btn btn-ghost" id="clear" hidden>مسح الكل</button>
        </div>
        <div class="prog-host"></div>
        <div class="out-host"></div>
      </section>`));

    const dropHost = ws.querySelector('.drop-host');
    const listHost = ws.querySelector('.list-host');
    const go = ws.querySelector('#go');
    const clear = ws.querySelector('#clear');
    const prog = progressBar();
    const out = ws.querySelector('.out-host');
    ws.querySelector('.prog-host').appendChild(prog.root);

    const list = createFileList({ reorder: true });
    listHost.appendChild(list.root);
    let files = [];

    const drop = dropZone({
      accept: 'application/pdf,.pdf',
      multiple: true,
      title: 'اسحب ملفات PDF هنا أو اضغط للاختيار',
      hint: 'ملفان أو أكثر — يمكنك تغيير الترتيب بعد الإضافة',
    });
    dropHost.appendChild(drop);

    function refresh() {
      const ready = files.length >= 2;
      go.disabled = !ready;
      clear.hidden = files.length === 0;
      go.textContent = ready ? `دمج ${files.length} ملفات` : 'دمج الملفات';
      go.innerHTML = ready ? `${icon('merge', 18)} دمج ${files.length} ملفات` : `${icon('merge', 18)} دمج الملفات`;
    }
    list.onChange(() => refresh());

    drop.addEventListener('files', async (e) => {
      const incoming = e.detail;
      const added = [];
      for (const f of incoming) {
        if (!/\.pdf$/i.test(f.name)) { toast(`تخطّينا «${f.name}»: ليس ملف PDF.`, 'err'); continue; }
        if (!(await looksLikePdf(f))) { toast(`تخطّينا «${f.name}»: الملف ليس PDF صالحًا.`, 'err'); continue; }
        added.push(f);
      }
      if (!added.length) return;
      files = files.concat(added);
      list.set(files);
      refresh();
      // عدد الصفحات لكل ملف
      try {
        const { PDFDocument } = await loadPdfLib();
        for (const f of files) {
          if (f.meta) continue;
          try {
            const doc = await PDFDocument.load(await readArrayBuffer(f), { ignoreEncryption: true });
            f.meta = `${fmtInt(doc.getPageCount())} صفحة`;
          } catch (_) {
            f.meta = 'غير قابل للقراءة';
          }
        }
        list.set(files);
      } catch (_) { /* المكتبة ستُحمّل عند الدمج */ }
    });

    clear.onclick = () => {
      files = [];
      list.set(files);
      refresh();
      out.replaceChildren();
    };

    go.onclick = async () => {
      if (files.length < 2) return;
      out.replaceChildren();
      setBusy(go, true, 'جارٍ الدمج…');
      prog.show();
      try {
        const { PDFDocument } = await loadPdfLib();
        const merged = await PDFDocument.create();
        let pages = 0;
        for (let i = 0; i < files.length; i++) {
          prog.set(i, files.length, `الملف ${i + 1} من ${files.length}`);
          const buf = await readArrayBuffer(files[i]);
          const src = await PDFDocument.load(buf, { ignoreEncryption: true });
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
          pages += copied.length;
        }
        prog.set(files.length, files.length, 'حفظ الملف');
        const bytes = await merged.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = 'ملف-مدموج.pdf';
        out.replaceChildren(resultPanel({ blob, name, pages, source: files.reduce((s, f) => s + f.size, 0) }));
        toast('تم دمج الملفات.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        refresh();
        prog.hide();
      }
    };

    function resultPanel({ blob, name, pages, source }) {
      const box = el(`
        <div class="result">
          <div class="r-head">${icon('check', 17)} الملف جاهز</div>
          <div class="r-name">${name}</div>
          <div class="r-stats">
            <span>الصفحات: <b>${fmtInt(pages)}</b></span>
            <span>الحجم: <b>${fmtBytes(blob.size)}</b></span>
            ${source ? `<span>مجموع الأصلي: <b>${fmtBytes(source)}</b></span>` : ''}
          </div>
          <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
        </div>`);
      box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
      return box;
    }
  },
};
