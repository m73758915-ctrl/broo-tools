import { loadPdfJs, humanError } from '/js/core/libs.js';
import { el, icon, fmtInt, downloadBlob, toast, setBusy, progressBar, errorBox, normalizeDigits } from '/js/core/ui.js';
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
          <div class="field">
            <label for="pages">الصفحات</label>
            <input type="text" id="pages" placeholder="اتركه فارغًا لكل الصفحات، أو اكتب مثل: 1-3, 7">
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('text', 18)} استخراج النص</button>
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

    let file = null, pdfDoc = null;

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    ws.querySelector('.drop-host').appendChild(drop);

    ws.querySelector('#reset').onclick = () => {
      file = null; pdfDoc = null;
      infoHost.replaceChildren(); out.replaceChildren(); opts.hidden = true;
      prog.hide(); drop.style.display = '';
    };

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/\.pdf$/i.test(f.name) || !(await looksLikePdf(f))) { toast('هذا ليس ملف PDF صالحًا.', 'err'); return; }
      infoHost.replaceChildren(el('<div class="kv" style="margin-top:12px"><span>جارٍ قراءة الملف…</span></div>'));
      try {
        const pdfjs = await loadPdfJs();
        const data = new Uint8Array(await readArrayBuffer(f));
        pdfDoc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
        file = f;
        infoHost.replaceChildren(el(`
          <div class="kv" style="margin-top:12px">
            <span><b>${f.name}</b></span><span>الصفحات: <b>${fmtInt(pdfDoc.numPages)}</b></span>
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
        const text = ws.querySelector('#pages').value.trim();
        const list = text ? parseRanges(text, pdfDoc.numPages) : Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1);
        if (!list.length) throw new Error('لم تختر أي صفحة.');
        let all = '';
        for (let i = 0; i < list.length; i++) {
          prog.set(i, list.length, `الصفحة ${list[i]}`);
          const page = await pdfDoc.getPage(list[i]);
          const content = await page.getTextContent();
          const line = content.items.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim();
          all += `\n===== صفحة ${list[i]} =====\n` + line + '\n';
          page.cleanup();
        }
        const clean = all.trim();
        if (!clean.replace(/=====.*=====/g, '').trim()) {
          out.replaceChildren(el(`<div class="notice">لم يُعثر على نص في هذه الصفحات — يبدو الملف صورة ممسوحة ضوئيًا. استخدم أداة «PDF إلى صور» ثم أي أداة قراءة نصوص.</div>`));
          return;
        }
        const blob = new Blob([clean], { type: 'text/plain;charset=utf-8' });
        const name = `${baseName(file.name)}.txt`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} النص جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats">
              <span>الصفحات: <b>${fmtInt(list.length)}</b></span>
              <span>الكلمات: <b>${fmtInt(clean.split(/\s+/).filter(Boolean).length)}</b></span>
              <span>الحجم: <b>${(blob.size / 1024).toFixed(1)} كيلوبايت</b></span>
            </div>
            <textarea id="preview" rows="8" style="font-family:inherit;line-height:1.7">${clean.slice(0, 4000).replace(/</g, '&lt;')}</textarea>
            <div class="r-actions">
              <button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف النصي</button>
              <button class="btn btn-ghost" id="copy">نسخ النص</button>
            </div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        box.querySelector('#copy').onclick = async () => {
          try { await navigator.clipboard.writeText(clean); toast('تم نسخ النص.', 'ok'); }
          catch (_) { toast('تعذّر النسخ — حدّد النص وانسخه يدويًا.', 'err'); }
        };
        out.replaceChildren(box);
        toast('تم استخراج النص.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        prog.hide();
      }
    };
  },
};
