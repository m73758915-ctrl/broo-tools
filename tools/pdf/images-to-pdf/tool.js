import { loadPdfLib, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, fmtInt, downloadBlob, toast, setBusy, progressBar, errorBox } from '/js/core/ui.js';
import { dropZone, createFileList, readArrayBuffer } from '/js/core/files.js';

const SIZES = {
  a4: { w: 595.28, h: 841.89 },
  letter: { w: 612, h: 792 },
  fit: null,
};

async function decode(file) {
  if ('createImageBitmap' in window) return createImageBitmap(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذّرت قراءة الصورة: ' + file.name));
    img.src = URL.createObjectURL(file);
  });
}

async function toPngBytes(file) {
  const bmp = await decode(file);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width || bmp.naturalWidth;
  canvas.height = bmp.height || bmp.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bmp, 0, 0);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر الصور</div>
        <div class="drop-host"></div>
        <div class="list-host"></div>
        <div class="opts" hidden>
          <div class="row-2">
            <div class="field">
              <label for="size">مقاس الصفحة</label>
              <select id="size">
                <option value="a4">A4</option>
                <option value="letter">Letter</option>
                <option value="fit">بحجم الصورة</option>
              </select>
            </div>
            <div class="field">
              <label for="margin">الهامش</label>
              <select id="margin">
                <option value="0">بدون هامش</option>
                <option value="18" selected>صغير</option>
                <option value="36">متوسط</option>
              </select>
            </div>
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go">${icon('file', 18)} إنشاء ملف PDF</button>
            <button class="btn btn-ghost" id="clear">مسح الكل</button>
          </div>
          <div class="prog-host"></div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const dropHost = ws.querySelector('.drop-host');
    const opts = ws.querySelector('.opts');
    const go = ws.querySelector('#go');
    const out = ws.querySelector('.out-host');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);

    const list = createFileList({ reorder: true });
    ws.querySelector('.list-host').appendChild(list.root);
    let files = [];

    const drop = dropZone({
      accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif',
      multiple: true,
      title: 'اسحب الصور هنا أو اضغط للاختيار',
      hint: 'PNG، JPG، WebP — يمكنك ترتيبها بعد الإضافة',
    });
    dropHost.appendChild(drop);

    function refresh() {
      opts.hidden = files.length === 0;
      go.disabled = files.length === 0;
      go.innerHTML = files.length ? `${icon('file', 18)} إنشاء PDF من ${files.length} صور` : `${icon('file', 18)} إنشاء ملف PDF`;
    }
    list.onChange(refresh);

    drop.addEventListener('files', async (e) => {
      const imgs = e.detail.filter((f) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name));
      if (imgs.length !== e.detail.length) toast('تخطّينا الملفات التي ليست صورًا.', 'err');
      files = files.concat(imgs);
      list.set(files);
      refresh();
      for (const f of files) {
        if (f.meta) continue;
        try {
          const bmp = await decode(f);
          f.meta = `${bmp.width || bmp.naturalWidth} × ${bmp.height || bmp.naturalHeight}`;
        } catch (_) { f.meta = 'غير قابلة للقراءة'; }
      }
      list.set(files);
    });

    ws.querySelector('#clear').onclick = () => {
      files = [];
      list.set(files);
      refresh();
      out.replaceChildren();
      prog.hide();
    };

    go.onclick = async () => {
      if (!files.length) return;
      out.replaceChildren();
      setBusy(go, true, 'جارٍ الإنشاء…');
      prog.show();
      try {
        const { PDFDocument } = await loadPdfLib();
        const doc = await PDFDocument.create();
        const size = SIZES[ws.querySelector('#size').value];
        const margin = Number(ws.querySelector('#margin').value) || 0;

        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          prog.set(i, files.length, `الصورة ${i + 1} من ${files.length}`);
          const bytes = new Uint8Array(await readArrayBuffer(f));
          let img;
          if (/png$/i.test(f.type) || /\.png$/i.test(f.name)) img = await doc.embedPng(bytes);
          else if (/jpe?g$/i.test(f.type) || /\.jpe?g$/i.test(f.name)) img = await doc.embedJpg(bytes);
          else img = await doc.embedPng(await toPngBytes(f));

          const iw = img.width, ih = img.height;
          let pw, ph;
          if (size) {
            const landscape = iw > ih;
            pw = landscape ? size.h : size.w;
            ph = landscape ? size.w : size.h;
          } else {
            pw = (iw * 72) / 96;
            ph = (ih * 72) / 96;
          }
          const page = doc.addPage([pw, ph]);
          const availW = Math.max(1, pw - margin * 2);
          const availH = Math.max(1, ph - margin * 2);
          const k = Math.min(availW / iw, availH / ih);
          const w = iw * k, h = ih * k;
          page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
        }

        prog.set(files.length, files.length, 'حفظ الملف');
        const bytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = 'صور.pdf';
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الملف جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>الصفحات: <b>${fmtInt(files.length)}</b></span><span>الحجم: <b>${fmtBytes(blob.size)}</b></span></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(box);
        toast('تم إنشاء الملف.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        refresh();
        prog.hide();
      }
    };

    refresh();
  },
};
