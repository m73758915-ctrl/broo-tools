import { el, icon, esc, toast, fmtInt } from '/js/core/ui.js';

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast('تم النسخ.', 'ok'), () => toast('تعذّر النسخ.', 'err'));
  }
}

const T = [
  ['txt', 'text/plain', 'نص عادي', 'نصوص'],
  ['html', 'text/html', 'صفحة ويب', 'نصوص'],
  ['htm', 'text/html', 'صفحة ويب', 'نصوص'],
  ['css', 'text/css', 'ملف تنسيقات', 'نصوص'],
  ['csv', 'text/csv', 'قيم مفصولة بفواصل', 'نصوص'],
  ['md', 'text/markdown', 'نص ماركداون', 'نصوص'],
  ['xml', 'application/xml', 'مستند XML', 'بيانات'],
  ['json', 'application/json', 'بيانات JSON', 'بيانات'],
  ['jsonld', 'application/ld+json', 'بيانات JSON مرتبطة', 'بيانات'],
  ['yaml', 'application/yaml', 'بيانات YAML', 'بيانات'],
  ['yml', 'application/yaml', 'بيانات YAML', 'بيانات'],
  ['js', 'text/javascript', 'كود جافاسكربت', 'برمجة'],
  ['mjs', 'text/javascript', 'وحدة جافاسكربت', 'برمجة'],
  ['ts', 'text/typescript', 'كود TypeScript', 'برمجة'],
  ['map', 'application/json', 'خريطة مصدر', 'برمجة'],
  ['wasm', 'application/wasm', 'وحدة WebAssembly', 'برمجة'],
  ['pdf', 'application/pdf', 'مستند PDF', 'مستندات'],
  ['doc', 'application/msword', 'مستند وورد قديم', 'مستندات'],
  ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'مستند وورد', 'مستندات'],
  ['xls', 'application/vnd.ms-excel', 'جدول إكسل قديم', 'مستندات'],
  ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'جدول إكسل', 'مستندات'],
  ['ppt', 'application/vnd.ms-powerpoint', 'عرض بوربوينت قديم', 'مستندات'],
  ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'عرض بوربوينت', 'مستندات'],
  ['odt', 'application/vnd.oasis.opendocument.text', 'مستند ليبرأوفيس', 'مستندات'],
  ['ods', 'application/vnd.oasis.opendocument.spreadsheet', 'جدول ليبرأوفيس', 'مستندات'],
  ['rtf', 'application/rtf', 'نص منسّق', 'مستندات'],
  ['epub', 'application/epub+zip', 'كتاب إلكتروني', 'مستندات'],
  ['png', 'image/png', 'صورة PNG', 'صور'],
  ['jpg', 'image/jpeg', 'صورة JPEG', 'صور'],
  ['jpeg', 'image/jpeg', 'صورة JPEG', 'صور'],
  ['gif', 'image/gif', 'صورة GIF متحركة', 'صور'],
  ['webp', 'image/webp', 'صورة WebP', 'صور'],
  ['avif', 'image/avif', 'صورة AVIF', 'صور'],
  ['bmp', 'image/bmp', 'صورة نقطية', 'صور'],
  ['tif', 'image/tiff', 'صورة TIFF', 'صور'],
  ['tiff', 'image/tiff', 'صورة TIFF', 'صور'],
  ['ico', 'image/x-icon', 'أيقونة', 'صور'],
  ['svg', 'image/svg+xml', 'رسم متجهي', 'صور'],
  ['heic', 'image/heic', 'صورة آيفون', 'صور'],
  ['mp3', 'audio/mpeg', 'صوت MP3', 'صوت'],
  ['wav', 'audio/wav', 'صوت WAV', 'صوت'],
  ['ogg', 'audio/ogg', 'صوت Ogg', 'صوت'],
  ['oga', 'audio/ogg', 'صوت Ogg', 'صوت'],
  ['m4a', 'audio/mp4', 'صوت AAC', 'صوت'],
  ['aac', 'audio/aac', 'صوت AAC', 'صوت'],
  ['flac', 'audio/flac', 'صوت FLAC', 'صوت'],
  ['opus', 'audio/opus', 'صوت Opus', 'صوت'],
  ['weba', 'audio/webm', 'صوت WebM', 'صوت'],
  ['mp4', 'video/mp4', 'فيديو MP4', 'فيديو'],
  ['m4v', 'video/mp4', 'فيديو MP4', 'فيديو'],
  ['webm', 'video/webm', 'فيديو WebM', 'فيديو'],
  ['ogv', 'video/ogg', 'فيديو Ogg', 'فيديو'],
  ['mov', 'video/quicktime', 'فيديو QuickTime', 'فيديو'],
  ['avi', 'video/x-msvideo', 'فيديو AVI', 'فيديو'],
  ['mkv', 'video/x-matroska', 'فيديو Matroska', 'فيديو'],
  ['m3u8', 'application/vnd.apple.mpegurl', 'قائمة تشغيل HLS', 'فيديو'],
  ['ts', 'video/mp2t', 'مقطع بث', 'فيديو'],
  ['zip', 'application/zip', 'أرشيف مضغوط', 'أرشيف'],
  ['rar', 'application/vnd.rar', 'أرشيف RAR', 'أرشيف'],
  ['7z', 'application/x-7z-compressed', 'أرشيف 7-Zip', 'أرشيف'],
  ['tar', 'application/x-tar', 'أرشيف TAR', 'أرشيف'],
  ['gz', 'application/gzip', 'ضغط Gzip', 'أرشيف'],
  ['bz2', 'application/x-bzip2', 'ضغط Bzip2', 'أرشيف'],
  ['xz', 'application/x-xz', 'ضغط XZ', 'أرشيف'],
  ['woff', 'font/woff', 'خط ويب WOFF', 'خطوط'],
  ['woff2', 'font/woff2', 'خط ويب WOFF2', 'خطوط'],
  ['ttf', 'font/ttf', 'خط TrueType', 'خطوط'],
  ['otf', 'font/otf', 'خط OpenType', 'خطوط'],
  ['apk', 'application/vnd.android.package-archive', 'تطبيق أندرويد', 'برامج'],
  ['exe', 'application/vnd.microsoft.portable-executable', 'برنامج ويندوز', 'برامج'],
  ['msi', 'application/x-msdownload', 'مثبّت ويندوز', 'برامج'],
  ['dmg', 'application/x-apple-diskimage', 'قرص ماك', 'برامج'],
  ['deb', 'application/vnd.debian.binary-package', 'حزمة دبيان', 'برامج'],
  ['iso', 'application/x-iso9660-image', 'صورة قرص', 'برامج'],
  ['eml', 'message/rfc822', 'رسالة بريد', 'بريد'],
  ['ics', 'text/calendar', 'تقويم', 'بيانات'],
  ['vcf', 'text/vcard', 'بطاقة تواصل', 'بيانات'],
  ['sql', 'application/sql', 'أوامر قاعدة بيانات', 'بيانات'],
  ['sh', 'application/x-sh', 'سكربت شل', 'برمجة'],
  ['py', 'text/x-python', 'كود بايثون', 'برمجة'],
  ['php', 'application/x-httpd-php', 'كود PHP', 'برمجة'],
  ['ipynb', 'application/x-ipynb+json', 'دفتر Jupyter', 'بيانات'],
  ['ttl', 'text/turtle', 'بيانات RDF', 'بيانات'],
];

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> ابحث بالامتداد أو بالنوع</div>
        <div class="field">
          <input type="search" id="q" placeholder="مثال: pdf، صورة، application/json، zip…">
          <span class="hint">اضغط «نسخ» لنسخ نوع MIME. جميع الأنواع القياسية كما تُستخدم في ترويسة Content-Type.</span>
        </div>
        <div class="kv" id="count"></div>
        <div id="list" style="margin-top:12px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const list = $('#list'), count = $('#count'), q = $('#q');

    function render() {
      const term = q.value.trim().toLowerCase();
      const rows = T.filter(([ext, mime, desc, cat]) =>
        !term || ext.includes(term) || mime.toLowerCase().includes(term) || desc.includes(term) || cat.includes(term));
      count.innerHTML = `<span>النتائج: <b>${fmtInt(rows.length)}</b> من ${fmtInt(T.length)}</span>`;
      list.replaceChildren();
      if (!rows.length) {
        list.appendChild(el('<div class="empty"><strong>لا نتائج</strong>جرّب امتدادًا مثل docx أو نوعًا مثل audio.</div>'));
        return;
      }
      rows.forEach(([ext, mime, desc, cat]) => {
        const row = el(`
          <div class="frow" style="margin-bottom:8px;align-items:flex-start">
            <span class="f-ico" dir="ltr" style="font-family:ui-monospace,monospace;font-size:12.5px;color:var(--gold)">.${esc(ext)}</span>
            <div class="f-main">
              <div class="f-name" dir="ltr" style="font-family:ui-monospace,monospace;font-size:13px;word-break:break-all">${esc(mime)}</div>
              <div class="f-meta"><span>${esc(desc)}</span><span>${esc(cat)}</span></div>
            </div>
            <div class="f-actions"><button class="btn btn-ghost btn-sm" type="button">نسخ</button></div>
          </div>`);
        row.querySelector('button').onclick = () => copyText(mime);
        list.appendChild(row);
      });
    }

    q.addEventListener('input', render);
    render();
  },
};
