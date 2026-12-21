/* حركة الطبقة الفخمة: بارالاكس في الهيرو، وضوء يتبع المؤشر على البطاقات.
   بصري فقط — لا يغيّر أي سلوك، ويحترم prefers-reduced-motion. */

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let raf = 0;
let ticking = false;

function parallax() {
  const art = document.querySelector('.hero-art');
  if (!art) return;
  const y = window.scrollY || 0;
  if (y > 900) return;
  art.style.transform = `translate3d(0,${(y * 0.14).toFixed(2)}px,0)`;
  const chips = art.querySelectorAll('.chip-float');
  chips.forEach((c, i) => {
    c.style.setProperty('--py', `${(y * (0.05 + i * 0.03)).toFixed(2)}px`);
    c.style.transform = `translate3d(0,${(-y * (0.05 + i * 0.03)).toFixed(2)}px,0)`;
  });
}

function onScroll() {
  if (reduce()) return;
  if (ticking) return;
  ticking = true;
  raf = requestAnimationFrame(() => {
    parallax();
    ticking = false;
  });
}

function spotlight(e) {
  const card = e.target.closest && e.target.closest('.tool-card');
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${((e.clientX - r.left) / r.width * 100).toFixed(1)}%`);
  card.style.setProperty('--my', `${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`);
}

export function initPremium() {
  if (reduce()) return;
  window.addEventListener('scroll', onScroll, { passive: true });
  if (window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    document.addEventListener('pointermove', spotlight, { passive: true });
  }
  parallax();
}
