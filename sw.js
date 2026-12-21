/* ==========================================================================
   عامل الخدمة (Service Worker) — «أدوات برو»
   الهدف: بعد أول زيارة يعمل الموقع كاملًا بلا إنترنت (الغلاف، الفهرس، الخطوط).
   عند كل إصدار جديد غيّر VERSION فقط؛ الكاش القديم يُحذف تلقائيًا عند التنشيط.
   ========================================================================== */
const VERSION = '2026-12-21.2';
const SHELL_CACHE = 'broo-shell-' + VERSION;
const RUNTIME_CACHE = 'broo-runtime-' + VERSION;
const SHELL_URL = '/index.html';

/* الخطوط المستخدمة فعليًا في الواجهة (متن + عناوين + أرقام) */
const FONTS = [
  '/assets/fonts/ibm-plex-sans-arabic-400-arabic.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-400-latin.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-500-arabic.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-500-latin.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-600-arabic.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-600-latin.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-700-arabic.woff2',
  '/assets/fonts/ibm-plex-sans-arabic-700-latin.woff2',
  '/assets/fonts/tajawal-400-arabic.woff2',
  '/assets/fonts/tajawal-400-latin.woff2',
  '/assets/fonts/tajawal-500-arabic.woff2',
  '/assets/fonts/tajawal-500-latin.woff2',
  '/assets/fonts/tajawal-700-arabic.woff2',
  '/assets/fonts/tajawal-700-latin.woff2',
  '/assets/fonts/tajawal-800-arabic.woff2',
  '/assets/fonts/tajawal-800-latin.woff2',
  '/assets/fonts/space-grotesk-500-latin.woff2',
  '/assets/fonts/space-grotesk-700-latin.woff2',
];

/* الغلاف + الكود + فهرس الأدوات: كل ما يلزم لفتح أي صفحة بلا شبكة */
const SHELL = [
  '/',
  SHELL_URL,
  '/manifest.webmanifest',
  '/assets/style.css',
  '/assets/themes.css',
  '/assets/premium.css',
  '/assets/fonts.css',
  '/assets/favicon.svg',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  '/assets/icons/icon-maskable-512.png',
  '/assets/icons/apple-touch-icon.png',
  '/js/app.js',
  '/js/config.js',
  '/js/router.js',
  '/js/pwa.js',
  '/js/core/files.js',
  '/js/core/libs.js',
  '/js/core/motion.js',
  '/js/core/premium.js',
  '/js/core/registry.js',
  '/js/core/ui.js',
  '/js/views/home.js',
  '/js/views/catalogue.js',
  '/js/views/tool.js',
  '/js/views/about.js',
  '/js/views/notfound.js',
  '/data/categories.json',
  '/data/pdf.json',
  '/data/images.json',
  '/data/text.json',
  '/data/dev.json',
  '/data/calc.json',
  '/data/security.json',
  '/data/design.json',
  ...FONTS,
];

/* ------------------------------- التثبيت -------------------------------- */
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    /* نُخزّن كل عنصر على حدة حتى لا يُفشل عنصر واحد التثبيت كله */
    await Promise.all(SHELL.map(async (url) => {
      try {
        await cache.add(new Request(url, { cache: 'reload', credentials: 'same-origin' }));
      } catch (_) { /* عنصر مفقود لا يوقف الباقي */ }
    }));
    await self.skipWaiting();
  })());
});

/* ------------------------------ التنشيط --------------------------------- */
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, RUNTIME_CACHE]);
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* ------------------------------- الاستراتيجيات --------------------------- */

/* من الكاش أولًا (سريع جدًا)، ومع غيابه من الشبكة */
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res && res.ok && res.type === 'basic') cache.put(request, res.clone());
  return res;
}

/* من الكاش فورًا مع تحديث صامت في الخلفية */
async function staleWhileRevalidate(request, cacheName, event) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const network = fetch(request).then((res) => {
    if (res && res.ok && res.type === 'basic') cache.put(request, res.clone());
    return res;
  });
  if (hit) {
    if (event) event.waitUntil(network.catch(() => {}));
    return hit;
  }
  return network;
}

/* التنقل: نعرض غلاف التطبيق من الكاش فورًا ونحدّثه في الخلفية.
   بهذا تعمل الروابط العميقة مثل /t/merge-pdf بلا إنترنت. */
async function handleNavigation(request, event) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(SHELL_URL);
  const network = fetch(request).then((res) => {
    const type = res.headers.get('content-type') || '';
    if (res.ok && type.includes('text/html')) cache.put(SHELL_URL, res.clone());
    return res;
  });
  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }
  try {
    return await network;
  } catch (_) {
    return new Response(
      '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>أدوات برو</title>' +
      '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#03100e;color:#f2fbf8;font-family:system-ui,sans-serif">' +
      '<div style="text-align:center;padding:24px"><h1 style="font-size:20px;margin:0 0 8px">لا يوجد اتصال</h1>' +
      '<p style="color:#9fc0b7;margin:0">افتح الموقع مرة واحدة وأنت متصل، وسيعمل بعدها بلا إنترنت.</p></div></body></html>',
      { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

/* -------------------------------- التوجيه -------------------------------- */
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;          // الموقع لا يعتمد على أي مصدر خارجي
  if (request.headers.has('range')) return;                  // طلبات المقاطع تبقى على الشبكة

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request, event));
    return;
  }

  const path = url.pathname;

  /* مكتبات ثقيلة: تُخزَّن بعد أول استخدام، وتُقرأ من الكاش بعدها */
  if (path.startsWith('/js/lib/')) {
    event.respondWith(cacheFirst(request, RUNTIME_CACHE));
    return;
  }

  /* أكواد الأدوات: ٢٩١ ملفًا تُحمَّل عند الحاجة فقط */
  if (path.startsWith('/tools/')) {
    event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE, event));
    return;
  }

  /* فهرس الأدوات: من الكاش فورًا مع تحديث في الخلفية */
  if (path.startsWith('/data/')) {
    event.respondWith(staleWhileRevalidate(request, SHELL_CACHE, event));
    return;
  }

  /* بقية ملفات الواجهة (أنماط، خطوط، أيقونات، سكربتات) */
  if (path.startsWith('/assets/') || path.startsWith('/js/')) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }

  event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE, event));
});
