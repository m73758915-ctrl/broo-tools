/* حركة خفيفة: ظهور العناصر عند التمرير، وتتابع بطاقات القوائم. */

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let io = null;

function observer() {
  if (io || reduce || !('IntersectionObserver' in window)) return io;
  io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    });
  }, { rootMargin: '0px 0px 260px 0px', threshold: 0.01 });
  return io;
}

/** يضيف .reveal لكل العناصر داخل النطاق ويعرضها عند دخولها الشاشة. */
export function reveal(scope) {
  const nodes = Array.from((scope || document).querySelectorAll('.reveal'));
  if (reduce || !('IntersectionObserver' in window)) {
    nodes.forEach((n) => n.classList.add('in'));
    return;
  }
  const ob = observer();
  nodes.forEach((n, i) => {
    if (n.classList.contains('in')) return;
    if (!n.style.getPropertyValue('--i')) n.style.setProperty('--i', String(Math.min(i, 8)));
    ob.observe(n);
  });
}
