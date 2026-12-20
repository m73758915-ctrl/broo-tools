import { el, icon, fmtBytes, downloadBlob, toast, setBusy, progressBar, errorBox, normalizeDigits } from '/js/core/ui.js';
import { dropZone, createFileList } from '/js/core/files.js';
import { humanError } from '/js/core/libs.js';

/** يضيف كل العناصر الجذرية من نص HTML إلى الحاوية (el() يعيد العنصر الأول فقط). */
function addAll(host, html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  host.append(...t.content.children);
}


const ACCEPT = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve({ img, url }); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تعذّر فتح الصورة — تأكد أنها صورة صالحة.')); };
    img.src = url;
  });
}
function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('تعذّر إنشاء الصورة الناتجة.'))), type, quality);
  });
}

export default {
  mount(ws) {
    addAll(ws, `
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر الصور</div>
        <div class="drop-host"></div>
        <div class="list-host"></div>
      </section>
      <section class="panel opts" hidden>
        <div class="panel-title"><span class="step">٢</span> شكل الشبكة</div>
        <div class="row-2">
          <div class="field">
            <label for="cols">عدد الأعمدة</label>
            <select id="cols">
              <option value="0" selected>تلقائي</option>
              <option value="1">١</option>
              <option value="2">٢</option>
              <option value="3">٣</option>
              <option value="4">٤</option>
            </select>
          </div>
          <div class="field">
            <label for="bg">لون الخلفية</label>
            <input type="color" id="bg" value="#ffffff" style="width:100%;height:42px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.045)">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="gap">المسافة بين الصور (بكسل)</label>
            <input type="number" id="gap" min="0" max="80" step="2" value="10" inputmode="numeric">
          </div>
          <div class="field">
            <label for="pad">الهامش الخارجي (بكسل)</label>
            <input type="number" id="pad" min="0" max="120" step="2" value="10" inputmode="numeric">
          </div>
        </div>
        <div class="field">
          <label>طريقة ملء الخانة</label>
          <div class="seg" id="fit">
            <button data-fit="contain" class="is-active">احتواء (بلا قص)</button>
            <button data-fit="cover">تغطية (قصّ الحواف)</button>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('merge', 18)} دمج الصور</button>
          <button class="btn btn-ghost" id="clear">مسح الكل</button>
        </div>
        <div class="prog-host"></div>
      </section>
      <section class="panel out-panel" hidden>
        <div class="panel-title"><span class="step">٣</span> النتيجة</div>
        <div class="out-host"></div>
      </section>`);

    const opts = ws.querySelector('.opts');
    const outPanel = ws.querySelector('.out-panel');
    const outHost = ws.querySelector('.out-host');
    const listHost = ws.querySelector('.list-host');
    const go = ws.querySelector('#go');
    const prog = progressBar();
    ws.querySelector('.prog-host').appendChild(prog.root);

    const list = createFileList({ reorder: true });
    listHost.appendChild(list.root);
    let fit = 'contain';

    const drop = dropZone({ accept: ACCEPT, multiple: true, title: 'اسحب الصور هنا أو اضغط للاختيار', hint: 'صورتان أو أكثر — رتّبها بعد الإضافة' });
    ws.querySelector('.drop-host').appendChild(drop);

    drop.addEventListener('files', async (e) => {
      const files = list.files.slice();
      for (const f of e.detail) {
        if (!/^image\//.test(f.type)) { toast(`تخطّينا «${f.name}»: ليس صورة.`, 'err'); continue; }
        try {
          const { img, url } = await loadImage(f);
          URL.revokeObjectURL(url);
          f.w = img.naturalWidth;
          f.h = img.naturalHeight;
          f.meta = `${f.w}×${f.h}`;
          files.push(f);
        } catch (err) { toast(err.message, 'err'); }
      }
      list.set(files);
      refresh();
    });
    list.onChange(() => refresh());

    function refresh() {
      const n = list.files.length;
      opts.hidden = n < 1;
      go.disabled = n < 2;
      go.innerHTML = n >= 2 ? `${icon('merge', 18)} دمج ${n} صور` : `${icon('merge', 18)} دمج الصور`;
    }

    ws.querySelectorAll('#fit button').forEach((b) => {
      b.onclick = () => {
        ws.querySelectorAll('#fit button').forEach((x) => x.classList.remove('is-active'));
        b.classList.add('is-active');
        fit = b.dataset.fit;
      };
    });
    ws.querySelector('#clear').onclick = () => { list.set([]); refresh(); outPanel.hidden = true; };

    go.onclick = async () => {
      const files = list.files.slice();
      if (files.length < 2) return;
      outPanel.hidden = true;
      setBusy(go, true, 'جارٍ الدمج…');
      prog.show();
      try {
        const imgs = [];
        for (let i = 0; i < files.length; i++) {
          prog.set(i, files.length, `تحميل الصورة ${i + 1} من ${files.length}`);
          const { img, url } = await loadImage(files[i]);
          URL.revokeObjectURL(url);
          imgs.push(img);
        }
        const num = (id, d) => {
          const v = Number(normalizeDigits(ws.querySelector(id).value));
          return Number.isFinite(v) && v >= 0 ? v : d;
        };
        const gap = num('#gap', 10);
        const pad = num('#pad', 10);
        let cols = Number(ws.querySelector('#cols').value) || Math.ceil(Math.sqrt(imgs.length));
        cols = Math.max(1, Math.min(cols, imgs.length));
        const rows = Math.ceil(imgs.length / cols);
        const bg = ws.querySelector('#bg').value;

        let cellW = Math.max(...imgs.map((i) => i.naturalWidth));
        let cellH = Math.max(...imgs.map((i) => i.naturalHeight));
        const maxOut = 2600;
        const totalW = cols * cellW + gap * (cols - 1) + pad * 2;
        if (totalW > maxOut) {
          const k = maxOut / totalW;
          cellW = Math.max(16, Math.round(cellW * k));
          cellH = Math.max(16, Math.round(cellH * k));
        }
        const outW = cols * cellW + gap * (cols - 1) + pad * 2;
        const outH = rows * cellH + gap * (rows - 1) + pad * 2;
        if (outW * outH > 60e6) throw new Error('الصورة الناتجة كبيرة جدًا على المتصفح — قلّل عدد الصور أو استخدم صورًا أصغر.');

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, outW, outH);
        ctx.imageSmoothingQuality = 'high';
        imgs.forEach((img, i) => {
          const r = Math.floor(i / cols), c = i % cols;
          const x = pad + c * (cellW + gap);
          const y = pad + r * (cellH + gap);
          if (fit === 'cover') {
            const s = Math.max(cellW / img.naturalWidth, cellH / img.naturalHeight);
            const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
            ctx.save();
            ctx.beginPath();
            ctx.rect(x, y, cellW, cellH);
            ctx.clip();
            ctx.drawImage(img, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
            ctx.restore();
          } else {
            const s = Math.min(cellW / img.naturalWidth, cellH / img.naturalHeight);
            const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
            ctx.drawImage(img, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
          }
        });
        prog.set(files.length, files.length, 'تم');
        const blob = await canvasToBlob(canvas, 'image/png');
        const name = `دمج-${imgs.length}-صور.png`;
        outPanel.hidden = false;
        const box = el(`
          <div class="result">
            <div class="r-head">${icon('check', 17)} الصورة جاهزة</div>
            <div class="r-name">${name}</div>
            <div class="r-stats"><span>المقاس: <b>${outW}×${outH}</b></span><span>الشبكة: <b>${cols}×${rows}</b></span><span>الحجم: <b>${fmtBytes(blob.size)}</b></span></div>
            <img src="${canvas.toDataURL('image/jpeg', 0.6)}" alt="معاينة" style="max-width:100%;max-height:340px;object-fit:contain;border-radius:10px">
            <div class="r-actions"><button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل الصورة</button></div>
          </div>`);
        box.querySelector('#dl').onclick = () => downloadBlob(blob, name);
        outHost.replaceChildren(box);
        toast('تم دمج الصور.', 'ok');
      } catch (err) {
        outPanel.hidden = false;
        outHost.replaceChildren(errorBox(humanError(err)));
      } finally {
        setBusy(go, false);
        prog.hide();
      }
    };
  },
};
