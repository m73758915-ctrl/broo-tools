# أدوات برو

موقع أدوات ملفات عربي بالكامل، كل أداة فيه تعمل داخل المتصفح: لا رفع ملفات، لا حسابات، لا تتبّع.

- الواجهة: HTML/CSS/JS ثابتة بلا إطار عمل، RTL، ثيم غامق، حركة خفيفة.
- كل أداة في مجلد مستقل: `tools/<category>/<tool-id>/`.
- الفهرس مُولَّد من ملفات `meta.json`: `npm run registry` → `data/<category>.json`.
- المكتبات: pdf-lib (تعديل PDF)، pdf.js (قراءة/رسم الصفحات)، fflate (ZIP) — كلها محلية في `js/lib/`.

## تشغيل محلي

```bash
npm run dev      # http://localhost:4173
npm run registry # إعادة بناء الفهرس بعد إضافة أداة
```

## الاختبارات

تحتاج Chrome مثبّتًا (المسار الافتراضي `/usr/bin/google-chrome`، أو عيّنه بمتغيّر `CHROME`).

```bash
npm install          # يثبّت puppeteer-core (اختبارات فقط)
npm run dev &        # الخادم المحلي على 4173
npm test             # اختبارات وظيفية لأدوات PDF على ملفات حقيقية
npm run test:smoke   # يفتح كل أداة جاهزة ويتأكد أنها تعمل بلا أخطاء
npm run test:security # تشفير/فك تشفير، رفض كلمة سر خاطئة، وبصمة شهادة
```

ملفات الاختبار في `tests/fixtures/` (PDF وصور صغيرة مرفوعة مع المستودع)، ولقطات الشاشة في `tests/out/` و`tests/smoke-shots/`.

## النشر على Vercel

المشروع ثابت بالكامل. ملف `vercel.json` يعيد كتابة كل المسارات إلى `index.html` (موجّه History API) ويضبط التخزين المؤقت للأصول. اربط المستودع بـ Vercel وسيُنشر تلقائيًا عند كل دفعة إلى `main`.

## بنية المشروع

```
index.html            الهيكل العام (هيدر، فوتر، حاوية التطبيق)
assets/               التنسيقات والخطوط والأيقونة
js/app.js             تسجيل المسارات وتشغيل التطبيق
js/router.js          موجّه History API
js/config.js          اسم الموقع (مكان واحد)
js/core/              أدوات مشتركة: ui, files, libs, motion, registry
js/views/             صفحات: الرئيسية، الكتالوج، صفحة الأداة، كيف يعمل
js/lib/               مكتبات الطرف الثالث (محلية)
data/                 فهرس الأدوات (مُولَّد)
tools/<cat>/<id>/     كل أداة: meta.json + tool.js (+ style.css اختياري)
scripts/build-registry.js
CONVENTION.md         طريقة إضافة أداة (اقرأه قبل أي إضافة)
```

## إضافة أداة

اقرأ `CONVENTION.md`. باختصار: أنشئ `tools/<category>/<id>/meta.json` و`tool.js`، ثم `npm run registry`.

## تغيير اسم الموقع

`js/config.js` → `SITE.name`. يُستخدم في الهيدر والفوتر وعناوين الصفحات والميتا.
