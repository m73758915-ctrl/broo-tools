import { SITE } from '../config.js';
import { el, esc, icon } from '../core/ui.js';
import { loadRegistry } from '../core/registry.js';

function toolCard(t) {
  return `
    <a class="tool-card reveal" href="/t/${t.id}" data-link>
      <span class="tc-icon">${icon(t.icon, 22)}</span>
      <span class="tc-name">${esc(t.title)}</span>
      <span class="tc-desc">${esc(t.description)}</span>
      <span class="tc-foot"><span class="badge live">جاهزة</span><span class="tc-arrow">${icon('arrowLeft', 17)}</span></span>
    </a>`;
}

export async function home() {
  document.title = SITE.name;
  const { categories, tools } = await loadRegistry();
  const ready = tools.filter((t) => t.ready);
  const building = categories
    .map((c) => ({ ...c, planned: tools.filter((t) => t.category === c.id && !t.ready) }))
    .filter((c) => c.planned.length);

  return el(`
  <div>
    <section class="hero">
      <div class="wrap hero-grid">
        <div class="hero-copy">
          <span class="eyebrow"><i></i> يعمل مباشرة داخل متصفحك</span>
          <h1>أدوات ملفاتك كلها، <em>داخل المتصفح</em></h1>
          <p class="lead">دمج، تقسيم، ضغط، ترتيب صفحات، وتحويل بين الصيغ — كلها تجري على جهازك. لا يُرفع أي ملف، ولا حاجة إلى حساب.</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="/tools" data-link>تصفّح الأدوات ${icon('arrowLeft', 18)}</a>
            <a class="btn btn-ghost btn-lg" href="/about" data-link>كيف يعمل؟</a>
          </div>
          <div class="hero-note">
            <span>${icon('check', 15)} لا يُرفع أي ملف إلى سيرفر</span>
            <span>${icon('check', 15)} بدون تسجيل أو حساب</span>
            <span>${icon('check', 15)} مجاني بالكامل</span>
          </div>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="orb">
            <div class="orb-ring"></div>
            <div class="orb-ring r2"></div>
            <div class="orb-core">
              <svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 7.5 12 3l8 4.5-8 4.5-8-4.5Z"/><path d="M4 12.5 12 17l8-4.5"/><path d="M4 17.5 12 22l8-4.5"/>
              </svg>
            </div>
            <span class="chip-float c1">PDF</span>
            <span class="chip-float c2">${icon('image', 15)} صور</span>
            <span class="chip-float c3">${icon('compress', 15)} ضغط</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head reveal">
          <div>
            <h2>أدوات جاهزة الآن</h2>
            <p>${ready.length} أدوات تعمل بالكامل على جهازك، بدون رفع أي ملف.</p>
          </div>
          <a class="btn btn-ghost btn-sm" href="/tools" data-link>كل الأدوات ${icon('arrowLeft', 16)}</a>
        </div>
        <div class="grid">${ready.map(toolCard).join('')}</div>
      </div>
    </section>

    ${building.length ? `
    <section class="section">
      <div class="wrap">
        <div class="section-head reveal">
          <div>
            <h2>قيد البناء</h2>
            <p>أدوات قادمة في الدفعات التالية.</p>
          </div>
        </div>
        <div class="grid">
          ${building.map((c) => `
            <div class="tool-card is-soon reveal">
              <span class="tc-icon">${icon(c.icon, 22)}</span>
              <span class="tc-name">${esc(c.name)}</span>
              <span class="tc-desc">${esc(c.description)}</span>
              <span class="tc-foot"><span class="badge">قريبًا</span><span class="dim">${c.planned.map((p) => p.title).join(' · ')}</span></span>
            </div>`).join('')}
        </div>
      </div>
    </section>` : ''}

    <section class="section">
      <div class="wrap">
        <div class="section-head reveal">
          <div>
            <h2>لماذا «داخل المتصفح» تعني شيئًا هنا</h2>
            <p>الفرق بين أداة ترفع ملفك وأداة تعمل عليه محليًا.</p>
          </div>
        </div>
        <div class="info-grid">
          <div class="info-card reveal">
            <h3>${icon('shield', 17)} ملفاتك لا تُرفع</h3>
            <p>لا يوجد سيرفر يستقبل ملفاتك. الأداة تقرأ الملف داخل الصفحة وتنتج النتيجة في ذاكرة المتصفح، ثم تختفي عند إغلاق التبويب.</p>
          </div>
          <div class="info-card reveal">
            <h3>${icon('bolt', 17)} بدون حساب</h3>
            <p>لا تسجيل ولا بريد ولا انتظار رابط تحميل. افتح الأداة، اختر الملف، ونزّل النتيجة.</p>
          </div>
          <div class="info-card reveal">
            <h3>${icon('lock', 17)} لا تتبّع</h3>
            <p>لا تحليلات ولا إعلانات ولا ملفات تعريف ارتباط للتتبّع. لا نعرف من أنت ولا ما الملفات التي تعالجها.</p>
          </div>
        </div>
      </div>
    </section>
  </div>`);
}
