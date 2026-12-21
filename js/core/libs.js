/* تحميل المكتبات الثقيلة عند الحاجة فقط (لا تُحمّل في الصفحة الرئيسية). */

let pdfLibPromise = null;
export function loadPdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  if (!pdfLibPromise) {
    pdfLibPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/js/lib/pdf-lib.min.js';
      s.onload = () => (window.PDFLib ? resolve(window.PDFLib) : reject(new Error('تعذّر تحميل مكتبة PDF.')));
      s.onerror = () => reject(new Error('تعذّر تحميل مكتبة PDF. تحقّق من الاتصال بالإنترنت.'));
      document.head.appendChild(s);
    });
  }
  return pdfLibPromise;
}

let pdfjsPromise = null;
export function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!pdfjsPromise) {
    pdfjsPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/js/lib/pdfjs.min.js';
      s.onload = () => {
        const lib = window.pdfjsLib;
        if (!lib) return reject(new Error('تعذّر تحميل قارئ PDF.'));
        lib.GlobalWorkerOptions.workerSrc = '/js/lib/pdfjs.worker.min.js';
        resolve(lib);
      };
      s.onerror = () => reject(new Error('تعذّر تحميل قارئ PDF. تحقّق من الاتصال بالإنترنت.'));
      document.head.appendChild(s);
    });
  }
  return pdfjsPromise;
}

let zipPromise = null;
export function loadZip() {
  if (!zipPromise) zipPromise = import('/js/lib/fflate.mjs');
  return zipPromise;
}

/** رسالة خطأ مفهومة بالعربية من أي استثناء. */
export function humanError(err) {
  const name = (err && err.name) || '';
  const msg = (err && err.message) || '';
  /* أداة لم تُخزَّن على الجهاز بعد (أول فتح وأنت بلا إنترنت) */
  if (/dynamically imported module|Failed to fetch|NetworkError|networkerror|Load failed/i.test(msg) ||
      (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return 'هذه الأداة لم تُنزَّل على جهازك بعد. افتحها مرة واحدة وأنت متصل بالإنترنت، وستعمل بعدها بلا اتصال.';
  }
  if (name === 'PasswordException' || /password/i.test(msg)) {
    return 'الملف محمي بكلمة سر. أزل الحماية أولًا ثم أعد المحاولة.';
  }
  if (name === 'InvalidPDFException' || /Invalid PDF|no pdf header/i.test(msg)) {
    return 'تعذّر قراءة الملف — يبدو أنه تالف أو ليس ملف PDF صالحًا.';
  }
  if (/memory|allocation/i.test(msg)) {
    return 'الملف كبير جدًا على ذاكرة المتصفح. جرّب ملفًا أصغر أو أغلق بعض التبويبات.';
  }
  return msg || 'حدث خطأ غير متوقع.';
}
