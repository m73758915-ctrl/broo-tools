/* تسجيل عامل الخدمة: بعد أول زيارة يعمل الموقع بلا إنترنت.
   لا يسجّل على http (إلا للتطوير المحلي) لأن المتصفحات ترفض ذلك. */

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  const { protocol, hostname } = location;
  const allowed = protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1';
  if (!allowed) return;

  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;

  /* عند وصول إصدار جديد: نعيد التحميل مرة واحدة فقط، وبعد التثبيت الأول لا شيء */
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !hadController) return;
    reloading = true;
    location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      /* فشل التسجيل لا يؤثر على عمل الموقع */
    });
  });
}
