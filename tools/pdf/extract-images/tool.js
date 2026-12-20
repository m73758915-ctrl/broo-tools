import { loadPdfJs, loadZip, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, fmtInt, downloadBlob, toast, setBusy, progressBar, errorBox } from '/js/core/ui.js';
import { dropZone, looksLikePdf, readArrayBuffer, baseName } from '/js/core/files.js';

function imageToCanvas(pdfjs, img) {
  const w = img.width || (img.bitmap && img.bitmap.width);
  const h = img.height || (img.bitmap && img.bitmap.height);
  if (!w || !h) return null;
  const canvas = document.createElement('canvas');
  canvas.dir = 'ltr';
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.direction = 'ltr';
  if (img.bitmap) {
    ctx.drawImage(img.bitmap, 0, 0);
    return canvas;
  }
  const kind = img.kind;
  const data = img.data;
  if (!data) return null;
  if (kind === pdfjs.ImageKind.RGBA_32BPP || kind === pdfjs.ImageKind.RGB_24BPP) {
    const out = ctx.createImageData(w, h);
    if (kind === pdfjs.ImageKind.RGBA_32BPP) out.data.set(data.subarray(0, w * h * 4));
    else {
      for (let i = 0, j = 0; i < w * h; i++, j += 3) {
        out.data[i * 4] = data[j];
        out.data[i * 4 + 1] = data[j + 1];
        out.data[i * 4 + 2] = data[j + 2];
        out.data[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
    return canvas;
  }
  if (kind === pdfjs.ImageKind.GRAYSCALE_1BPP) {
    const out = ctx.createImageData(w, h);
    const rowBytes = (w + 7) >> 3;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const bit = (data[y * rowBytes + (x >> 3)] >> (7 - (x & 7))) & 1;
        const v = bit ? 255 : 0;
        const i = (y * w + x) * 4;
        out.data[i] = out.data[i + 1] = out.data[i + 2] = v;
        out.data[i + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
    return canvas;
  }
  return null;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر ملف PDF</div>
        <div class="drop-host"></div>
        <div class="info-host"></div>
        <div class="opts" hidden>
          <div class="field" style="margin-top:18px">
            <label for="min">أصغر مقاس مقبول للصورة (بكسل)</label>
            <input type="number" id="min" value="64" min="0" step="1">
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('imgStack', 18)} استخرج الصور</button>
            <button class="btn btn-ghost" id="reset">ملف آخر</button>
          </div>
          <div class="prog-host"></div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const infoHost = ws.querySelector('.info-host');
    const opts = ws.querySelector('.opts');
    const out = ws.querySelector('.out-host');
    const go = ws.querySelector('#go');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);
    let file = null;
    let pdfDoc = null;

    const drop = dropZone({ accept: '.pdf,application/pdf', multiple: false, title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'الصور المدمجة فقط — لا يُرفع الملف لأي جهة' });
    ws.querySelector('.drop-host').appendChild(drop);

    ws.querySelector('#reset').onclick = () => {
      file = null;
      pdfDoc = null;
      out.replaceChildren();
      infoHost.replaceChildren();
      opts.hidden = true;
      go.disabled = true;
      drop.style.display = '';
    };

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/\.pdf$/i.test(f.name) || !(await looksLikePdf(f))) { toast('هذا ليس ملف PDF صالحًا.', 'err'); return; }
      out.replaceChildren();
      infoHost.replaceChildren(el('<div class="kv" style="margin-top:12px"><span>جارٍ قراءة الملف…</span></div>'));
      try {
        const pdfjs = await loadPdfJs();
        const data = new Uint8Array(await readArrayBuffer(f));
        pdfDoc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
        file = f;
        infoHost.replaceChildren(el(`
          <div class="kv" style="margin-top:12px">
            <span><b>${f.name}</b></span><span>الصفحات: <b>${fmtInt(pdfDoc.numPages)}</b></span><span>الحجم: <b>${fmtBytes(f.size)}</b></span>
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
      setBusy(go, true, 'جارٍ الاستخراج…');
      prog.show();
      try {
        const pdfjs = await loadPdfJs();
        const minSize = Math.max(0, Number(ws.querySelector('#min').value) || 0);
        const seen = new Set();
        const found = [];

        for (let p = 1; p <= pdfDoc.numPages; p++) {
          prog.set(p - 1, pdfDoc.numPages, `الصفحة ${p} من ${pdfDoc.numPages}`);
          const page = await pdfDoc.getPage(p);
          const ops = await page.getOperatorList();
          for (let i = 0; i < ops.fnArray.length; i++) {
            const fn = ops.fnArray[i];
            const isImg = fn === pdfjs.OPS.paintImageXObject || fn === pdfjs.OPS.paintJpegXObject || fn === pdfjs.OPS.paintImageMaskXObject;
            if (!isImg) continue;
            const name = ops.argsArray[i][0];
            if (!name || seen.has(name)) continue;
            seen.add(name);
            let img = null;
            try {
              img = await new Promise((resolve) => {
                let done = false;
                const finish = (v) => { if (!done) { done = true; resolve(v); } };
                try { page.objs.get(name, finish); } catch (err) { finish(null); }
                setTimeout(() => finish(null), 1500);
              });
            } catch (err) { img = null; }
            if (!img) continue;
            if ((img.width || 0) < minSize || (img.height || 0) < minSize) continue;
            const canvas = imageToCanvas(pdfjs, img);
            if (!canvas) continue;
            const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
            if (!blob) continue;
            found.push({ name: `صورة-ص${String(p).padStart(2, '0')}-${String(found.length + 1).padStart(2, '0')}.png`, blob, w: canvas.width, h: canvas.height });
          }
          page.cleanup();
        }

        prog.set(pdfDoc.numPages, pdfDoc.numPages, 'تم');
        if (!found.length) {
          out.replaceChildren(el('<div class="notice">ما لقيت صورًا مدمجة بهذا المقاس في الملف. جرّب تقليل الحد الأدنى للمقاس.</div>'));
          toast('لا صور مستخرجة.', 'err');
          return;
        }

        const base = baseName(file.name);
        let blob, name;
        const multi = found.length > 1;
        if (multi) {
          const { zipSync } = await loadZip();
          const entries = {};
          for (const f of found) entries[f.name] = new Uint8Array(await f.blob.arrayBuffer());
          blob = new Blob([zipSync(entries, { level: 6 })], { type: 'application/zip' });
          name = `${base}-صور.zip`;
        } else {
          blob = found[0].blob;
          name = `${base}.png`;
        }

        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats">
              <span>الصور: <b>${fmtInt(found.length)}</b></span>
              <span>الحجم: <b>${fmtBytes(blob.size)}</b></span>
              <span>المقاسات: <b>${found.slice(0, 4).map((f) => f.w + '×' + f.h).join('، ')}${found.length > 4 ? '…' : ''}</b></span>
            </div>
            <div class="thumbs" style="margin-top:14px"></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} ${multi ? 'تنزيل الصور (ZIP)' : 'تنزيل الصورة'}</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        const thumbs = box.querySelector('.thumbs');
        for (const f of found.slice(0, 8)) {
          const url = URL.createObjectURL(f.blob);
          thumbs.appendChild(el(`<div class="thumb"><img src="${url}" alt="" style="max-width:100%;border-radius:10px"><div class="t-bar"><span class="t-num">${f.w}×${f.h}</span></div></div>`));
        }
        out.replaceChildren(box);
        toast(`استخرجنا ${found.length} صورة.`, 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        prog.hide();
      }
    };
  },
};
