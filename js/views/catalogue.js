import { title } from '../config.js';
import { el, icon, esc } from '../core/ui.js';
import { loadRegistry } from '../core/registry.js';

/* مستمع لوحة مفاتيح واحد فقط للفهرس، يُستبدل عند كل زيارة */
let keyHandler = null;

const norm = (s) =>
  String(s).toLowerCase()
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[\u064B-\u0652\u0670]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function card(t) {
  if (!t.ready) {
    return `
    <div class="tool-card is-soon reveal" data-soon="1" data-cat="${t.category}"
         data-hay="${esc(norm([t.title, t.description, (t.keywords || []).join(' ')].join(' ')))}">
      <span class="tc-icon">${icon(t.icon, 22)}</span>
      <span class="tc-name">${esc(t.title)}</span>
      <span class="tc-desc">${esc(t.description)}</span>
      <span class="tc-foot"><span class="badge">قريبًا</span></span>
    </div>`;
  }
  return `
    <a class="tool-card reveal" href="/t/${t.id}" data-link data-tool="${t.id}" data-cat="${t.category}"
       data-hay="${esc(norm([t.title, t.description, (t.keywords || []).join(' ')].join(' ')))}">
      <span class="tc-icon">${icon(t.icon, 22)}</span>
      <span class="tc-name">${esc(t.title)}</span>
      <span class="tc-desc">${esc(t.description)}</span>
      <span class="tc-foot"><span class="badge live">جاهزة</span><span class="tc-arrow">${icon('arrowLeft', 17)}</span></span>
    </a>`;
}

export async function catalogue({ query }) {
  document.title = title('كل الأدوات');
  const { categories, tools } = await loadRegistry();
  const q = (query.get('q') || '').trim();
  const cat = query.get('cat') || 'all';
  const readyCount = tools.filter((t) => t.ready).length;

  const view = el(`
  <div>
    <div class="wrap">
      <div class="page-head reveal">
        <h1>كل الأدوات</h1>
        <p>${readyCount} أداة جاهزة للاستخدام الآن${tools.length > readyCount ? `، و${tools.length - readyCount} قيد البناء` : ''}. كلها تعمل على جهازك.</p>
      </div>

      <div class="cat-bar" role="tablist" aria-label="الأقسام">
        <button class="chip" data-cat-btn="all">الكل <small>${tools.length}</small></button>
        ${categories.map((c) => {
          const n = tools.filter((t) => t.category === c.id).length;
          return `<button class="chip" data-cat-btn="${c.id}">${c.name} <small>${n}</small></button>`;
        }).join('')}
      </div>

      <div class="search-row">
        <div class="search">
          ${icon('search', 18)}
          <input type="search" id="tool-search" placeholder="ابحث عن أداة… (دمج، ضغط، صور)" autocomplete="off" value="${esc(q)}" aria-label="بحث في الأدوات">
          <span class="kbd" aria-hidden="true">/</span>
        </div>
        <div class="result-count" id="result-count"></div>
      </div>

      <div class="grid" id="tools-grid">${tools.map(card).join('')}</div>
      <div class="empty" id="empty" hidden>
        <strong>لا توجد أداة بهذا الاسم</strong>
        جرّب كلمة أبسط مثل «دمج» أو «ضغط»، أو اختر قسمًا آخر.
        <div class="empty-actions"><button class="btn btn-ghost btn-sm" id="empty-reset">امسح البحث وأظهر كل الأدوات</button></div>
      </div>
    </div>
  </div>`);

  const grid = view.querySelector('#tools-grid');
  const search = view.querySelector('#tool-search');
  const countEl = view.querySelector('#result-count');
  const emptyEl = view.querySelector('#empty');
  const catBtns = Array.from(view.querySelectorAll('[data-cat-btn]'));
  const items = Array.from(grid.children);

  let activeCat = cat;
  let term = norm(q);

  function apply() {
    let shown = 0;
    items.forEach((node) => {
      const okCat = activeCat === 'all' || node.dataset.cat === activeCat;
      const okText = !term || (node.dataset.hay || '').includes(term);
      const on = okCat && okText;
      node.hidden = !on;
      if (on) shown++;
    });
    emptyEl.hidden = shown !== 0;
    countEl.textContent = shown === 1 ? 'أداة واحدة' : shown + ' أدوات';
    catBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.catBtn === activeCat));
    const params = new URLSearchParams();
    if (search.value.trim()) params.set('q', search.value.trim());
    if (activeCat !== 'all') params.set('cat', activeCat);
    const qs = params.toString();
    history.replaceState({}, '', '/tools' + (qs ? '?' + qs : ''));
  }

  search.addEventListener('input', () => { term = norm(search.value); apply(); });
  catBtns.forEach((b) => b.addEventListener('click', () => { activeCat = b.dataset.catBtn; apply(); }));

  /* مسح البحث من حالة الفراغ */
  view.querySelector('#empty-reset').addEventListener('click', () => {
    search.value = '';
    term = '';
    activeCat = 'all';
    apply();
    search.focus();
  });

  /* اختصار «/» للبحث و«Esc» للمسح — كما في أدوات سطح المكتب */
  if (keyHandler) document.removeEventListener('keydown', keyHandler);
  keyHandler = (e) => {
    if (!document.body.contains(search)) {
      document.removeEventListener('keydown', keyHandler);
      keyHandler = null;
      return;
    }
    const typing = /^(input|textarea|select)$/i.test((e.target.tagName || '')) || e.target.isContentEditable;
    if (e.key === '/' && !typing) {
      e.preventDefault();
      search.focus();
      search.select();
    } else if (e.key === 'Escape' && document.activeElement === search && search.value) {
      search.value = '';
      term = '';
      apply();
    }
  };
  document.addEventListener('keydown', keyHandler);

  apply();

  return view;
}
