import { SITE } from './config.js';
import { route, setNotFound, start, onBeforeRender } from './router.js';
import { home } from './views/home.js';
import { catalogue } from './views/catalogue.js';
import { toolPage } from './views/tool.js';
import { about } from './views/about.js';
import { notFound } from './views/notfound.js';
import { reveal } from './core/motion.js';
import { registerServiceWorker } from './pwa.js';
import { initPremium } from './core/premium.js';

// اسم الموقع من مكان واحد
document.querySelectorAll('[data-brand="ar"]').forEach((n) => { n.textContent = SITE.name; });
document.querySelectorAll('[data-brand="en"]').forEach((n) => { n.remove(); });
const metaDesc = document.querySelector('meta[name="description"]');
if (metaDesc) metaDesc.setAttribute('content', SITE.description);

route('/', home);
route('/tools', catalogue);
route('/t/:slug', toolPage);
route('/about', about);
setNotFound(notFound);

onBeforeRender((path) => {
  document.querySelectorAll('.nav a').forEach((a) => {
    const href = a.getAttribute('href');
    const active = href === '/' ? path === '/' : path === href || path.startsWith(href + '/') || (href === '/tools' && path.startsWith('/t/'));
    a.classList.toggle('is-active', active);
  });
  reveal(document);
  // انتقال الصفحة
  const app = document.getElementById('app');
  if (app) {
    app.classList.remove('page-in');
    void app.offsetWidth;
    app.classList.add('page-in');
  }
});

start();
registerServiceWorker();
initPremium();
