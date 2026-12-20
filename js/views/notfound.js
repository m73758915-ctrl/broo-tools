import { title } from '../config.js';
import { el, icon } from '../core/ui.js';

export function notFound() {
  document.title = title('الصفحة غير موجودة');
  return el(`
  <div class="wrap" style="padding:70px 20px;text-align:center">
    <h1 style="font-size:clamp(26px,5vw,40px)">هذه الصفحة غير موجودة</h1>
    <p class="muted" style="margin-top:12px">ربما تغيّر الرابط أو أن الأداة لم تُنشأ بعد.</p>
    <div style="margin-top:26px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
      <a class="btn btn-primary" href="/tools" data-link>كل الأدوات ${icon('arrowLeft', 17)}</a>
      <a class="btn btn-ghost" href="/" data-link>الرئيسية</a>
    </div>
  </div>`);
}
