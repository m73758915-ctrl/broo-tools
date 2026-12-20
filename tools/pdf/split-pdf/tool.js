import { loadPdfLib, loadZip, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, fmtInt, downloadBlob, toast, setBusy, progressBar, errorBox, normalizeDigits } from '/js/core/ui.js';
import { dropZone, looksLikePdf, readArrayBuffer, baseName } from '/js/core/files.js';

/** "1-3, 5, 8-10" → [0,1,2,4,7,8,9] */
function parseRanges(text, max) {
  const out = [];
  const parts = normalizeDigits(text).split(',').map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new Error('اكتب أرقام الصفحات، مثل: 1-3, 5');
  for (const p of parts) {
    const m = p.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) {
      let a = parseInt(m[1], 10), b = parseInt(m[2], 10);
      if (a > b) [a, b] = [b, a];
      if (a < 1 || b > max) throw new Error(`النطاق «${p}» خارج عدد الصفحات (1–${max}).`);
      for (let i = a; i <= b; i++) out.push(i - 1);
    } else if (/^\d+$/.test(p)) {
      const n = parseInt(p, 10);
      if (n < 1 || n > max) throw new Error(`الصفحة ${n} خارج النطاق (1–${max}).`);
      out.push(n - 1);
    } else {
      throw new Error(`صيغة غير مفهومة: «${p}». استخدم أرقامًا أو نطاقات مثل 2-5.`);
    }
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
          <div class="panel-title" style="margin-top:22px"><span class="step">٢</span> كيف تريد التقسيم؟</div>
          <div class="seg" id="mode">
            <button data-mode="ranges" class="is-active">نطاقات محددة</button>
            <button data-mode="chunks">كل N صفحات</button>
            <button data-mode="each">صفحة لكل ملف</button>
          </div>
          <div class="field" id="f-ranges" style="margin-top:16px">
            <label for="ranges">الصفحات المطلوبة</label>
            <input type="text" id="ranges" placeholder="مثال: 1-3, 5, 8-10" inputmode="numeric">
            <span class="hint">تُدمج كل الصفحات المختارة في ملف واحد بالترتيب.</span>
          </div>
          <div class="field" id="f-chunks" style="margin-top:16px" hidden>
            <label for="chunk">عدد الصفحات في كل ملف</label>
            <input type="number" id="chunk" min="1" value="1" inputmode="numeric">
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('split', 18)} تقسيم</button>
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
    const prog = progressBar();
    const out = ws.querySelector('.out-host');
    ws.querySelector('.prog-host').appendChild(prog.root);

    let file = null, doc = null, numPages = 0, mode = 'ranges';

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    dropHost.appendChild(drop);

    ws.querySelectorAll('#mode button').forEach((b) => {
      b.onclick = () => {
        mode = b.dataset.mode;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === b));
        ws.querySelector('#f-ranges').hidden = mode !== 'ranges';
        ws.querySelector('#f-chunks').hidden = mode !== 'chunks';
      };
    });

    ws.querySelector('#reset').onclick = () => {
      file = null; doc = null; numPages = 0;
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
      out.replaceChildren();
      infoHost.replaceChildren(el(`<div class="kv" style="margin-top:12px"><span>جارٍ قراءة الملف…</span></div>`));
      try {
        const { PDFDocument } = await loadPdfLib();
        doc = await PDFDocument.load(await readArrayBuffer(f), { ignoreEncryption: true });
        file = f; numPages = doc.getPageCount();
        infoHost.replaceChildren(el(`
          <div class="kv" style="margin-top:12px">
            <span><b>${f.name}</b></span>
            <span>الصفحات: <b>${fmtInt(numPages)}</b></span>
            <span>الحجم: <b>${fmtBytes(f.size)}</b></span>
          </div>`));
        ws.querySelector('#ranges').placeholder = `مثال: 1-${Math.min(3, numPages)}, ${Math.min(5, numPages)}`;
        ws.querySelector('#chunk').max = String(numPages);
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
      setBusy(go, true, 'جارٍ التقسيم…');
      prog.show();
      try {
        const { PDFDocument } = await loadPdfLib();
        const src = await PDFDocument.load(await readArrayBuffer(file), { ignoreEncryption: true });
        const base = baseName(file.name);

        if (mode === 'ranges') {
          const idx = parseRanges(ws.querySelector('#ranges').value, numPages);
          if (!idx.length) throw new Error('لم تختر أي صفحة.');
          prog.set(1, 2, 'استخراج الصفحات');
          const dst = await PDFDocument.create();
          const copied = await dst.copyPages(src, idx);
          copied.forEach((p) => dst.addPage(p));
          const bytes = await dst.save({ useObjectStreams: true });
          const blob = new Blob([bytes], { type: 'application/pdf' });
          const name = `${base}-صفحات.pdf`;
          out.replaceChildren(resultPanel({ blob, name, count: idx.length, pages: idx.length, multi: false }));
          toast('تم استخراج الصفحات.', 'ok');
        } else {
          const step = mode === 'chunks' ? Math.max(1, parseInt(ws.querySelector('#chunk').value, 10) || 1) : 1;
          const groups = [];
          for (let i = 0; i < numPages; i += step) {
            const g = [];
            for (let j = i; j < Math.min(i + step, numPages); j++) g.push(j);
            groups.push(g);
          }
          const { zipSync } = await loadZip();
          const entries = {};
          const pad = (n) => String(n).padStart(String(groups.length).length, '0');
          for (let gi = 0; gi < groups.length; gi++) {
            prog.set(gi, groups.length, `ملف ${gi + 1} من ${groups.length}`);
            const dst = await PDFDocument.create();
            const copied = await dst.copyPages(src, groups[gi]);
            copied.forEach((p) => dst.addPage(p));
            const bytes = await dst.save({ useObjectStreams: true });
            entries[`${pad(gi + 1)}-${base}.pdf`] = bytes;
          }
          prog.set(groups.length, groups.length, 'ضغط الملفات');
          const zipped = zipSync(entries, { level: 6 });
          const blob = new Blob([zipped], { type: 'application/zip' });
          const name = `${base}-مقسّم.zip`;
          out.replaceChildren(resultPanel({ blob, name, count: groups.length, pages: numPages, multi: true }));
          toast('تم إنشاء الملفات.', 'ok');
        }
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        prog.hide();
      }
    };

    function resultPanel({ blob, name, count, pages, multi }) {
      const box = el(`
        <div class="result">
          <div class="r-head">${icon('check', 17)} جاهز</div>
          <div class="r-name">${name}</div>
          <div class="r-stats">
            <span>${multi ? 'عدد الملفات' : 'الصفحات'}: <b>${fmtInt(count)}</b></span>
            <span>الحجم: <b>${fmtBytes(blob.size)}</b></span>
          </div>
          <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} ${multi ? 'تنزيل الملفات (ZIP)' : 'تنزيل الملف'}</button></div>
        </div>`);
      box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
      return box;
    }
  },
};
