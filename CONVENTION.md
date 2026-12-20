# طريقة إضافة أداة — أدوات برو

هذا الملف هو العقد بين كل من يضيف أدوات إلى الموقع. اتبعه حرفيًا حتى تعمل الدفعات المتوازية دون تعارض.

## القواعد الأساسية

1. **أداة = مجلد واحد مستقل.** لا تعدّل ملفات خارج مجلد أداتك إلا `data/<category>.json` (وهو مُولَّد، لا تكتبه بيدك).
2. **لا تعدّل هذه الملفات المشتركة:** `index.html`، `assets/style.css`، `js/app.js`، `js/router.js`، `js/config.js`، `js/core/*`. إن احتجت تنسيقًا جديدًا فاكتبه في `style.css` داخل مجلد أداتك.
3. **عربي بالكامل.** العنوان والوصف والرسائل والأخطاء كلها عربية. لا كلمات إنجليزية في الواجهة.
4. **يعمل داخل المتصفح فقط.** لا رفع ملفات، لا طلبات شبكة لبيانات المستخدم، لا حسابات، لا تتبّع. أي طلب شبكة مسموح فقط لتحميل مكتبة ثابتة من `/js/lib/`.
5. **الروابط العامة:** كل أداة على `/t/<tool-id>`.
6. **لا مكتبات جديدة** إلا إذا كانت ضرورية فعلًا؛ ضعها في `/js/lib/` وأضف سطرًا في `js/core/libs.js` إن لزم، واذكرها في تقريرك.

## بنية المجلد

```
tools/<category>/<tool-id>/
├── meta.json     ← بيانات الأداة (مطلوب)
├── tool.js       ← كود الأداة (مطلوب عندما تكون جاهزة)
└── style.css     ← اختياري، تنسيقات خاصة بالأداة
```

الأقسام المتاحة حاليًا: `pdf`, `images`, `text`, `dev`, `calc`, `security`, `design` (من `data/categories.json`).
لإضافة قسم جديد: أضفه إلى `data/categories.json` ثم `data/<id>.json` سيُبنى تلقائيًا.

## meta.json

```json
{
  "id": "merge-pdf",
  "category": "pdf",
  "title": "دمج ملفات PDF",
  "description": "اجمع عدة ملفات في ملف واحد، بالترتيب الذي تحدده.",
  "keywords": ["دمج", "ضم", "merge", "combine"],
  "icon": "merge",
  "order": 10,
  "ready": true,
  "style": null
}
```

| الحقل | إلزامي | الشرح |
| --- | --- | --- |
| `id` | نعم | لاتيني بحروف صغيرة وشرطات، **مطابق لاسم المجلد**، وفريد على مستوى الموقع كله |
| `category` | نعم | مطابق لاسم مجلد القسم |
| `title` | نعم | اسم الأداة بالعربية كما يظهر في الكتالوج |
| `description` | نعم | سطر أو سطران بالعربية: ماذا تفعل الأداة |
| `keywords` | لا | كلمات للبحث (عربية وإنجليزية) |
| `icon` | لا | اسم أيقونة من `js/core/ui.js` (`file, merge, split, compress, layers, image, imgStack, text, code, calc, ...`) — الافتراضي `file` |
| `order` | لا | رقم الترتيب داخل القسم (الأصغر أولًا) |
| `ready` | لا | `false` = أداة مخططة تظهر «قريبًا» ولا تحتاج `tool.js` |
| `style` | لا | اسم ملف CSS داخل مجلد الأداة، مثل `"style.css"` |

## tool.js

```js
import { el, icon, downloadBlob, toast } from '/js/core/ui.js';
import { dropZone } from '/js/core/files.js';

export default {
  // root: عنصر الحاوية. ctx.tool: بيانات الأداة من meta.
  mount(root, ctx) {
    root.appendChild(el(`<section class="panel">…</section>`));
  },
  // اختياري: يُنادى عند مغادرة الصفحة (تنظيف مؤقتات/مستمعات)
  unmount() {},
};
```

- استورد الملفات المشتركة بمسارات مطلقة تبدأ بـ `/js/…` (مستقلة عن عمق المجلد).
- استخدم أصناف CSS الموجودة: `panel`, `panel-title`, `step`, `drop`, `field`, `seg`, `actions`, `progress`, `result`, `notice`, `error`, `file-list`, `frow`, `thumbs`, `thumb`, `kv`, `info-grid`.
- المكوّنات الجاهزة في `js/core/`:
  - `ui.js`: `el, esc, icon, fmtBytes, fmtInt, downloadBlob, toast, setBusy, progressBar, errorBox, noticeBox, normalizeDigits`
  - `files.js`: `dropZone, createFileList, readArrayBuffer, readText, looksLikePdf, baseName`
  - `libs.js`: `loadPdfLib, loadPdfJs, loadZip, humanError` (تحميل عند الحاجة فقط)
  - `motion.js`: `reveal`
- المكتبات المتاحة في `/js/lib/`: `pdf-lib.min.js` (window.PDFLib)، `pdfjs.min.js` + `pdfjs.worker.min.js` (window.pdfjsLib)، `fflate.mjs` (ZIP).
- كل الأخطاء تُعرض بالعربية عبر `errorBox(humanError(err))`.

## التسجيل

الفهرس **مُولَّد**: لا تكتب `data/<category>.json` يدويًا.

```bash
npm run registry     # node scripts/build-registry.js
```

يقرأ كل `tools/*/*/meta.json`، يتحقق من التطابق والتفرّد، ويكتب `data/<category>.json`. إذا ظهرت مشاكل يطبعها ويخرج بالرمز 1.

## قائمة تحقق قبل تسليم أي أداة

- [ ] `npm run registry` يمرّ بدون أخطاء.
- [ ] `npm run dev` ثم فتح `/t/<id>` يعمل بلا أخطاء في الـ console.
- [ ] جرّبت الأداة على ملفات حقيقية وتحقّقت من الناتج (عدد الصفحات/الحجم/المحتوى).
- [ ] كل النصوص عربية، وRTL، ورسائل الخطأ مفهومة.
- [ ] لا طلبات شبكة لبيانات المستخدم، ولا حفظ دائم لملفات المستخدم.
- [ ] تعمل على الجوال بعرض 375px.
