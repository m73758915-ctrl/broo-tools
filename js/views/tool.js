import { title } from '../config.js';
import { el, icon, errorBox } from '../core/ui.js';
import { humanError } from '../core/libs.js';
import { loadRegistry, findTool } from '../core/registry.js';
import { reveal } from '../core/motion.js';

export async function toolPage({ params }) {
  const tool = await findTool(params.slug);
  if (!tool || !tool.ready) return null;
  const { categories, tools } = await loadRegistry();
  const cat = categories.find((c) => c.id === tool.category) || { name: 'أدوات', id: tool.category };
  document.title = title(tool.title);

  const sameCat = tools.filter((t) => t.ready && t.id !== tool.id && t.category === tool.category);
  const rest = tools.filter((t) => t.ready && t.id !== tool.id && t.category !== tool.category);
  const others = sameCat.concat(rest).slice(0, 3);

  const view = el(`
  <div class="tool-page">
    <div class="wrap">
      <nav class="crumbs" aria-label="مسار التصفح">
        <a href="/" data-link>الرئيسية</a><span>/</span>
        <a href="/tools" data-link>الأدوات</a><span>/</span>
        <a href="/tools?cat=${cat.id}" data-link>${cat.name}</a>
      </nav>

      <header class="tool-head">
        <span class="th-icon">${icon(tool.icon, 26)}</span>
        <div>
          <h1>${tool.title}</h1>
          <p class="th-sub">${tool.description}</p>
          <span class="privacy-pill">${icon('shield', 14)} يعمل داخل متصفحك — لا يُرفع أي ملف</span>
        </div>
      </header>

      <div class="tool-layout">
        <div class="workspace" id="tool-ws"></div>
        <aside class="tool-side">
          <div class="side-card reveal">
            <h3>${icon('lock', 16)} خصوصيتك</h3>
            <p>الملفات تُقرأ وتُعالَج داخل هذه الصفحة فقط. لا يوجد سيرفر يستلمها، ولا شيء يُحفظ بعد إغلاق التبويب.</p>
          </div>
          <div class="side-card reveal">
            <h3>${icon('bolt', 16)} نصيحة سريعة</h3>
            <p>اختر الملفات ثم اضغط الزر — النتيجة تظهر هنا كزر تنزيل مباشر.</p>
          </div>
          <div class="side-card reveal">
            <h3>${icon('layers', 16)} أدوات أخرى</h3>
            <div class="side-links">
              ${others.map((t) => `<a href="/t/${t.id}" data-link>${icon(t.icon, 15)} ${t.title}</a>`).join('')}
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>`);

  if (tool.style) {
    const href = `/tools/${tool.category}/${tool.id}/${tool.style}`;
    if (!document.querySelector(`link[data-tool-style="${href}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset.toolStyle = href;
      document.head.appendChild(link);
    }
  }

  const ws = view.querySelector('#tool-ws');
  try {
    const mod = await import(tool.path);
    mod.default.mount(ws, { tool });
  } catch (err) {
    console.error(err);
    ws.appendChild(errorBox(humanError(err)));
  }
  reveal(view);
  return view;
}
