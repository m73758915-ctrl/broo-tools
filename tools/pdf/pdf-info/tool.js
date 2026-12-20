import { loadPdfLib, humanError } from '/js/core/libs.js';
import { el, icon, fmtBytes, fmtInt, toast, errorBox, esc } from '/js/core/ui.js';
import { dropZone, looksLikePdf, readArrayBuffer } from '/js/core/files.js';

const fmtDate = (d) => (d ? new Intl.DateTimeFormat('ar', { dateStyle: 'long' }).format(d) : '—');

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر ملف PDF</div>
        <div class="drop-host"></div>
        <div class="out-host"></div>
      </section>`));
    const out = ws.querySelector('.out-host');
    const drop = dropZone({ accept: 'application/pdf,.pdf', title: 'اسحب ملف PDF هنا أو اضغط للاختيار', hint: 'ملف واحد' });
    ws.querySelector('.drop-host').appendChild(drop);

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      if (!/\.pdf$/i.test(f.name) || !(await looksLikePdf(f))) { toast('هذا ليس ملف PDF صالحًا.', 'err'); return; }
      out.replaceChildren(el('<div class="kv"><span>جارٍ القراءة…</span></div>'));
      try {
        const { PDFDocument } = await loadPdfLib();
        const doc = await PDFDocument.load(await readArrayBuffer(f), { ignoreEncryption: true });
        const pages = doc.getPages();
        const sizes = new Map();
        pages.forEach((p) => {
          const { width, height } = p.getSize();
          const key = Math.round(width) + '×' + Math.round(height);
          sizes.set(key, (sizes.get(key) || 0) + 1);
        });
        const rows = [
          ['اسم الملف', f.name],
          ['الحجم', fmtBytes(f.size)],
          ['عدد الصفحات', fmtInt(pages.length)],
          ['مقاسات الصفحات', Array.from(sizes.entries()).map(([k, n]) => k + ' (' + n + ')').join(' · ')],
          ['العنوان', doc.getTitle() || '—'],
          ['المؤلف', doc.getAuthor() || '—'],
          ['المنتج', doc.getProducer() || '—'],
          ['المنشئ', doc.getCreator() || '—'],
          ['تاريخ الإنشاء', fmtDate(doc.getCreationDate())],
          ['آخر تعديل', fmtDate(doc.getModificationDate())],
          ['الكلمات المفتاحية', doc.getKeywords() || '—'],
        ];
        const box = el(`
          <div class="result" style="border-color:rgba(53,230,196,.25);background:rgba(53,230,196,.045)">
            <div class="r-head">${icon('file', 17)} بيانات الملف</div>
            <div class="info-table">
              ${rows.map(([k, v]) => `<div class="info-row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}
            </div>
          </div>`);
        out.replaceChildren(box);
      } catch (err) {
        out.replaceChildren(errorBox(humanError(err)));
      }
    });
  },
};
