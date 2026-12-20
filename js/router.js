/* موجّه بسيط يعتمد History API: كل أداة لها رابطها الخاص. */

const routes = [];
let notFoundHandler = null;
let beforeRender = null;

export function route(pattern, handler) {
  routes.push({ pattern, parts: pattern.split('/').filter(Boolean), handler });
}

export function setNotFound(handler) { notFoundHandler = handler; }
export function onBeforeRender(fn) { beforeRender = fn; }

export function currentPath() {
  const p = location.pathname.replace(/\/+$/, '');
  return p || '/';
}

function match(path) {
  const segs = path.split('/').filter(Boolean);
  for (const r of routes) {
    if (r.parts.length !== segs.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < segs.length; i++) {
      const part = r.parts[i];
      if (part.startsWith(':')) params[part.slice(1)] = decodeURIComponent(segs[i]);
      else if (part !== segs[i]) { ok = false; break; }
    }
    if (ok) return { handler: r.handler, params };
  }
  return null;
}

export function navigate(to, { replace = false } = {}) {
  if (to === currentPath() + location.search) return;
  if (replace) history.replaceState({}, '', to);
  else history.pushState({}, '', to);
  resolve();
}

let rendering = false;
export async function resolve() {
  if (rendering) return;
  rendering = true;
  const app = document.getElementById('app');
  const path = currentPath();
  const found = match(path);
  try {
    let view = found
      ? await found.handler({ params: found.params, query: new URLSearchParams(location.search), path })
      : null;
    if (view == null) {
      view = notFoundHandler ? await notFoundHandler({ path }) : document.createTextNode('');
    }
    app.replaceChildren(view);
    if (beforeRender) beforeRender(path);
    window.scrollTo(0, 0);
  } catch (err) {
    console.error(err);
    app.replaceChildren();
    const box = document.createElement('div');
    box.className = 'wrap';
    box.style.padding = '60px 20px';
    box.textContent = 'حدث خطأ أثناء تحميل الصفحة. جرّب إعادة التحميل.';
    app.appendChild(box);
  } finally {
    rendering = false;
  }
}

export function start() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || !href.startsWith('/') || a.target === '_blank' || a.hasAttribute('download')) return;
    e.preventDefault();
    navigate(href);
  });
  window.addEventListener('popstate', () => resolve());
  resolve();
}
