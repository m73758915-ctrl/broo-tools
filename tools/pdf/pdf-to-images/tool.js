import { loadPdfJs, loadZip, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, fmtInt, downloadBlob, toast, setBusy, progressBar, errorBox, normalizeDigits } from '/js/core/ui.js';
import { dropZone, looksLikePdf, readArrayBuffer, baseName } from '/js/core/files.js';

function parseRanges(text, max) {
  const out = [];
  const parts = normalizeDigits(text).split(',').map((s) => s.trim()).filter(Boolean);
  for (const p of parts) {
    const m = p.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) {
      let a = parseInt(m[1], 10), b = parseInt(m[2], 10);
      if (a > b) [a, b] = [b, a];
      if (a < 1 || b > max) throw new Error(`النطاق «${p}» خارج عدد الصفحات (1–${max}).`);
      for (let i = a; i <= b; i++) out.push(i);
    } else if (/^\d+$/.test(p)) {
      const n = parseInt(p, 10);
      if (n < 1 || n > max) throw new Error(`الصفحة ${n} خارج النطاق (1–${max}).`);
      out.push(n);
    } else throw new Error(`صيغة غير مفهومة: «${p}».`);
  }
  return out;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر ملف PDF</div>
        <div class="drop-host"></div>
        <div class="info-host"></div>
        <div class="opts" hidden>
          <div class="row-2" style="margin-top:18px">
            <div class="field">
              <label>صيغة الصور</label>
              <div class="seg" id="fmt">
                <button data-fmt="png" class="is-active">PNG</button>
                <button data-fmt="jpeg">JPG</button>
              </div>
            </div>
            <div class="field">
              <label>الدقة</label>
              <div class="seg" id="scale">
                <button data-scale="1.5" class="is-active">عادية</button>
                <button data-scale="2.5">عالية</button>
                <button data-scale="4">عالية جدًا</button>
              </div>
            </div>
          </div>
          <div class="field">
            <label for="pages">الصفحات</label>
            <input type="text" id="pages" placeholder="اتركه فارغًا لكل الصفحات، أو اكتب مثل: 1-3, 7">
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('image', 18)} تحويل إلى صور</button>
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

    let file = null, pdfDoc = null, fmt = 'png', scale = 1.5;

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    dropHost.appendChild(drop);

    ws.querySelectorAll('#fmt button').forEach((b) => {
      b.onclick = () => { fmt = b.dataset.fmt; ws.querySelectorAll('#fmt button').forEach((x) => x.classList.toggle('is-active', x === b)); };
    });
    ws.querySelectorAll('#scale button').forEach((b) => {
      b.onclick = () => { scale = Number(b.dataset.scale); ws.querySelectorAll('#scale button').forEach((x) => x.classList.toggle('is-active', x === b)); };
    });
    ws.querySelector('#reset').onclick = () => {
      file = null; pdfDoc = null;
      infoHost.replaceChildren(); out.replaceChildren(); opts.hidden = true;
      prog.hide(); drop.style.display = '';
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
      setBusy(go, true, 'جارٍ التحويل…');
      prog.show();
      try {
        const text = ws.querySelector('#pages').value.trim();
        const list = text ? parseRanges(text, pdfDoc.numPages) : Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1);
        if (!list.length) throw new Error('لم تختر أي صفحة.');
        const mime = fmt === 'png' ? 'image/png' : 'image/jpeg';
        const ext = fmt === 'png' ? 'png' : 'jpg';
        const files = [];

        for (let i = 0; i < list.length; i++) {
          prog.set(i, list.length, `الصفحة ${list[i]}`);
          const page = await pdfDoc.getPage(list[i]);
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
          const blob = await new Promise((r) => canvas.toBlob(r, mime, 0.92));
          files.push({ name: `page-${String(list[i]).padStart(3, '0')}.${ext}`, data: new Uint8Array(await blob.arrayBuffer()), size: blob.size });
          page.cleanup();
          canvas.width = 0; canvas.height = 0;
        }

        const base = baseName(file.name);
        let blob, name;
        const multi = files.length > 1;
        if (multi) {
          prog.set(list.length, list.length, 'ضغط الصور');
          const { zipSync } = await loadZip();
          const entries = {};
          files.forEach((f) => { entries[f.name] = f.data; });
          blob = new Blob([zipSync(entries, { level: 6 })], { type: 'application/zip' });
          name = `${base}-صور.zip`;
        } else {
          blob = new Blob([files[0].data], { type: mime });
          name = `${base}.${ext}`;
        }
        const total = files.reduce((s, f) => s + f.size, 0);
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats">
              <span>${multi ? 'الصور' : 'الصيغة'}: <b>${multi ? fmtInt(files.length) : fmt.toUpperCase()}</b></span>
              <span>الحجم: <b>${fmtBytes(blob.size)}</b></span>
              ${multi ? `<span>الصور قبل الضغط: <b>${fmtBytes(total)}</b></span>` : ''}
            </div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} ${multi ? 'تنزيل الصور (ZIP)' : 'تنزيل الصورة'}</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(box);
        toast('تم التحويل.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        prog.hide();
      }
    };
  },
};
