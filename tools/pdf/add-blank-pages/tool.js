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
          <div class="row-2">
            <div class="field">
              <label for="count">عدد الصفحات الفارغة</label>
              <input type="number" id="count" value="1" min="1" max="50" inputmode="numeric">
            </div>
            <div class="field">
              <label for="where">الموضع</label>
              <select id="where">
                <option value="end">في النهاية</option>
                <option value="start">في البداية</option>
                <option value="after">بعد صفحة محددة</option>
              </select>
            </div>
          </div>
          <div class="field" id="afterField" hidden>
            <label for="after">رقم الصفحة</label>
            <input type="number" id="after" value="1" min="1" inputmode="numeric">
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('file', 18)} إضافة الصفحات</button>
            <button class="btn btn-ghost" id="reset">ملف آخر</button>
          </div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const infoHost = ws.querySelector('.info-host');
    const opts = ws.querySelector('.opts');
    const go = ws.querySelector('#go');
    const out = ws.querySelector('.out-host');
    let file = null, total = 0;

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    ws.querySelector('.drop-host').appendChild(drop);

    ws.querySelector('#where').addEventListener('change', (e) => {
      ws.querySelector('#afterField').hidden = e.target.value !== 'after';
    });
    ws.querySelector('#reset').onclick = () => {
      file = null; total = 0;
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
        file = f; total = doc.getPageCount();
        infoHost.replaceChildren(el(`
          <div class="kv" style="margin-top:12px">
            <span><b>${f.name}</b></span><span>الصفحات: <b>${fmtInt(total)}</b></span><span>الحجم: <b>${fmtBytes(f.size)}</b></span>
          </div>`));
        ws.querySelector('#after').max = String(total);
        opts.hidden = false;
        go.disabled = false;
        drop.style.display = 'none';
      } catch (err) { infoHost.replaceChildren(errorBox(humanError(err))); }
    });

    go.onclick = async () => {
      if (!file) return;
      out.replaceChildren();
      setBusy(go, true, 'جارٍ الإضافة…');
      try {
        const { PDFDocument } = await loadPdfLib();
        const doc = await PDFDocument.load(await readArrayBuffer(file), { ignoreEncryption: true });
        const count = Math.max(1, Math.min(50, Number(ws.querySelector('#count').value) || 1));
        const where = ws.querySelector('#where').value;
        const after = Math.max(1, Math.min(total, Number(ws.querySelector('#after').value) || 1));
        const ref = doc.getPage(0).getSize();
        let index = doc.getPageCount();
        if (where === 'start') index = 0;
        else if (where === 'after') index = after;
        for (let i = 0; i < count; i++) doc.insertPage(index + i, [ref.width, ref.height]);
        const bytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = `${baseName(file.name)}-صفحات-فارغة.pdf`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الملف جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats">
              <span>الصفحات الآن: <b>${fmtInt(total + count)}</b></span>
              <span>أُضيفت: <b>${fmtInt(count)}</b></span>
              <span>الحجم: <b>${fmtBytes(blob.size)}</b></span>
            </div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(box);
        toast('تمت الإضافة.', 'ok');
      } catch (err) { out.replaceChildren(errorBox(humanError(err))); }
      finally { setBusy(go, false); }
    };
  },
};
