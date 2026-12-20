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
            <label>الموضع</label>
            <div class="seg" id="pos">
              <button data-pos="bc" class="is-active">أسفل الوسط</button>
              <button data-pos="br">أسفل اليمين</button>
              <button data-pos="bl">أسفل اليسار</button>
              <button data-pos="tc">أعلى الوسط</button>
            </div>
          </div>
          <div class="field">
            <label>الشكل</label>
            <div class="seg" id="fmt">
              <button data-fmt="plain" class="is-active">1</button>
              <button data-fmt="of">1 / 12</button>
              <button data-fmt="dash">- 1 -</button>
            </div>
          </div>
          <div class="row-2">
            <div class="field">
              <label for="start">ابدأ الترقيم من</label>
              <input type="number" id="start" value="1" min="0" max="9999" inputmode="numeric">
            </div>
            <div class="field">
              <label for="size">حجم الخط</label>
              <input type="number" id="size" value="11" min="6" max="32" inputmode="numeric">
            </div>
          </div>
          <div class="field">
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
              <input type="checkbox" id="skipFirst" style="width:18px;height:18px;accent-color:#35e6c4">
              تجاهل الصفحة الأولى (الغلاف)
            </label>
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('file', 18)} إضافة الترقيم</button>
            <button class="btn btn-ghost" id="reset">ملف آخر</button>
          </div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const infoHost = ws.querySelector('.info-host');
    const opts = ws.querySelector('.opts');
    const go = ws.querySelector('#go');
    const out = ws.querySelector('.out-host');
    let file = null, pos = 'bc', fmt = 'plain';

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    ws.querySelector('.drop-host').appendChild(drop);

    ws.querySelectorAll('#pos button').forEach((b) => {
      b.onclick = () => { pos = b.dataset.pos; ws.querySelectorAll('#pos button').forEach((x) => x.classList.toggle('is-active', x === b)); };
    });
    ws.querySelectorAll('#fmt button').forEach((b) => {
      b.onclick = () => { fmt = b.dataset.fmt; ws.querySelectorAll('#fmt button').forEach((x) => x.classList.toggle('is-active', x === b)); };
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
      setBusy(go, true, 'جارٍ الإضافة…');
      try {
        const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
        const doc = await PDFDocument.load(await readArrayBuffer(file), { ignoreEncryption: true });
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const size = Math.max(6, Math.min(32, Number(ws.querySelector('#size').value) || 11));
        const start = Number(ws.querySelector('#start').value) || 1;
        const skipFirst = ws.querySelector('#skipFirst').checked;
        const pages = doc.getPages();
        const total = pages.length;

        pages.forEach((page, i) => {
          if (skipFirst && i === 0) return;
          const n = start + (skipFirst ? i - 1 : i);
          const label = fmt === 'plain' ? String(n) : fmt === 'of' ? n + ' / ' + total : '- ' + n + ' -';
          const { width, height } = page.getSize();
          const tw = font.widthOfTextAtSize(label, size);
          const margin = 24;
          let x = (width - tw) / 2;
          let y = margin;
          if (pos === 'br') x = width - tw - margin;
          else if (pos === 'bl') x = margin;
          else if (pos === 'tc') y = height - margin - size;
          page.drawText(label, { x, y, size, font, color: rgb(0.15, 0.15, 0.15) });
        });

        const bytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = `${baseName(file.name)}-مرقّم.pdf`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الملف جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>الصفحات: <b>${fmtInt(total)}</b></span><span>الحجم: <b>${fmtBytes(blob.size)}</b></span></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(box);
        toast('تمت إضافة الترقيم.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
      }
    };
  },
};
