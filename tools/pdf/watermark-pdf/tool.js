import { loadPdfLib, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, fmtInt, downloadBlob, toast, setBusy, errorBox } from '/js/core/ui.js';
import { dropZone, looksLikePdf, readArrayBuffer, baseName } from '/js/core/files.js';

/** يرسم النص على كانفس بخلفية شفافة (لدعم العربية) ويعيد PNG. */
async function textPng(text, color) {
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (_) {} }
  const size = 140;
  const font = '700 ' + size + "px 'IBM Plex Sans Arabic', system-ui, sans-serif";
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + size * 0.5;
  const h = Math.ceil(size * 1.6);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h / 2);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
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
            <label for="text">نص العلامة</label>
            <input type="text" id="text" placeholder="مثال: مسودة — محمد سعيد" maxlength="60">
            <span class="hint">يُكتب بالعربية كما هو، ويُطبَّق على كل الصفحات.</span>
          </div>
          <div class="field">
            <label for="opacity">الشفافية: <b id="op-val">18%</b></label>
            <input type="range" id="opacity" min="5" max="60" value="18" step="1" style="accent-color:#35e6c4">
          </div>
          <div class="row-2">
            <div class="field">
              <label>الزاوية</label>
              <div class="seg" id="rot">
                <button data-rot="0">٠°</button>
                <button data-rot="30" class="is-active">٣٠°</button>
                <button data-rot="45">٤٥°</button>
              </div>
            </div>
            <div class="field">
              <label>اللون</label>
              <div class="seg" id="color">
                <button data-color="#ffffff" class="is-active">أبيض</button>
                <button data-color="#111111">أسود</button>
                <button data-color="#14a08d">فيروزي</button>
              </div>
            </div>
          </div>
          <div class="field">
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
              <input type="checkbox" id="tile" style="width:18px;height:18px;accent-color:#35e6c4">
              تكرار العلامة على الصفحة (شبكة ٣×٣)
            </label>
          </div>
          <div class="actions">
            <button class="btn btn-primary" id="go" disabled>${icon('shield', 18)} إضافة العلامة</button>
            <button class="btn btn-ghost" id="reset">ملف آخر</button>
          </div>
          <div class="out-host"></div>
        </div>
      </section>`));

    const infoHost = ws.querySelector('.info-host');
    const opts = ws.querySelector('.opts');
    const go = ws.querySelector('#go');
    const out = ws.querySelector('.out-host');
    let file = null, rot = 30, color = '#ffffff';

    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    ws.querySelector('.drop-host').appendChild(drop);

    const opVal = ws.querySelector('#op-val');
    ws.querySelector('#opacity').addEventListener('input', (e) => { opVal.textContent = e.target.value + '%'; });

    ws.querySelectorAll('#rot button').forEach((b) => {
      b.onclick = () => { rot = Number(b.dataset.rot); ws.querySelectorAll('#rot button').forEach((x) => x.classList.toggle('is-active', x === b)); };
    });
    ws.querySelectorAll('#color button').forEach((b) => {
      b.onclick = () => { color = b.dataset.color; ws.querySelectorAll('#color button').forEach((x) => x.classList.toggle('is-active', x === b)); };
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
      const text = ws.querySelector('#text').value.trim();
      if (!text) { toast('اكتب نص العلامة أولًا.', 'err'); ws.querySelector('#text').focus(); return; }
      out.replaceChildren();
      setBusy(go, true, 'جارٍ الإضافة…');
      try {
        const { PDFDocument, degrees } = await loadPdfLib();
        const doc = await PDFDocument.load(await readArrayBuffer(file), { ignoreEncryption: true });
        const png = await doc.embedPng(await textPng(text, color));
        const opacity = Number(ws.querySelector('#opacity').value) / 100;
        const tile = ws.querySelector('#tile').checked;
        const theta = (rot * Math.PI) / 180;

        doc.getPages().forEach((page) => {
          const { width, height } = page.getSize();
          const share = tile ? 0.34 : 0.82;
          const w = width * share;
          const h = (w * png.height) / png.width;
          const spots = tile
            ? [0.2, 0.5, 0.8].flatMap((fx) => [0.2, 0.5, 0.8].map((fy) => [width * fx, height * fy]))
            : [[width / 2, height / 2]];
          spots.forEach(([cx, cy]) => {
            const x = cx - ((w / 2) * Math.cos(theta) - (h / 2) * Math.sin(theta));
            const y = cy - ((w / 2) * Math.sin(theta) + (h / 2) * Math.cos(theta));
            page.drawImage(png, { x, y, width: w, height: h, opacity, rotate: degrees(rot) });
          });
        });

        const bytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const name = `${baseName(file.name)}-علامة.pdf`;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الملف جاهز</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>الصفحات: <b>${fmtInt(doc.getPageCount())}</b></span><span>الحجم: <b>${fmtBytes(blob.size)}</b></span></div>
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الملف</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        out.replaceChildren(box);
        toast('تمت إضافة العلامة.', 'ok');
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
      }
    };
  },
};
