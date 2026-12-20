import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 3) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

const SHAPES = {
  square: { name: 'مربع', fields: [['s', 'طول الضلع']] },
  rect: { name: 'مستطيل', fields: [['w', 'العرض'], ['h', 'الطول']] },
  circle: { name: 'دائرة', fields: [['r', 'نصف القطر']] },
  triangle: { name: 'مثلث', fields: [['a', 'الضلع الأول'], ['b', 'الضلع الثاني'], ['c', 'الضلع الثالث']] },
  trapezoid: { name: 'شبه منحرف', fields: [['p', 'القاعدة الأولى'], ['q', 'القاعدة الثانية'], ['h', 'الارتفاع']] },
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الشكل</div>
        <div class="seg" id="shape">
          ${Object.entries(SHAPES).map(([k, s], i) => `<button type="button" data-s="${k}" class="${i === 0 ? 'is-active' : ''}">${s.name}</button>`).join('')}
        </div>
        <div id="fields" class="row-2" style="margin-top:18px"></div>
        <div class="out"></div>
      </section>`));

    const shapeBar = ws.querySelector('#shape');
    const fields = ws.querySelector('#fields');
    const out = ws.querySelector('.out');
    let shape = 'square';

    function build() {
      fields.innerHTML = SHAPES[shape].fields.map(([k, label]) => `
        <div class="field">
          <label for="f-${k}">${label}</label>
          <input id="f-${k}" class="shp" data-k="${k}" type="number" inputmode="decimal" step="any" min="0" placeholder="0">
        </div>`).join('');
      fields.querySelectorAll('.shp').forEach((i) => i.addEventListener('input', run));
      run();
    }

    shapeBar.querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        shape = btn.dataset.s;
        shapeBar.querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === btn));
        build();
      };
    });

    function values() {
      const v = {};
      fields.querySelectorAll('.shp').forEach((i) => { v[i.dataset.k] = num(i.value); });
      return v;
    }

    function run() {
      const v = values();
      const need = SHAPES[shape].fields.map(([k]) => k);
      if (need.some((k) => v[k] === null)) { out.replaceChildren(); return; }
      if (need.some((k) => v[k] <= 0)) { out.innerHTML = '<div class="error">كل الأطوال يجب أن تكون أكبر من صفر.</div>'; return; }

      let area = 0, perim = null, extra = '';

      if (shape === 'square') {
        area = v.s * v.s;
        perim = 4 * v.s;
        extra = `القطر: <b>${fmt(v.s * Math.SQRT2)}</b>`;
      } else if (shape === 'rect') {
        area = v.w * v.h;
        perim = 2 * (v.w + v.h);
        extra = `القطر: <b>${fmt(Math.hypot(v.w, v.h))}</b>`;
      } else if (shape === 'circle') {
        area = Math.PI * v.r * v.r;
        perim = 2 * Math.PI * v.r;
        extra = `القطر: <b>${fmt(2 * v.r)}</b> — المحيط (المحيط الدائري) هو نفسه طول الدائرة`;
      } else if (shape === 'triangle') {
        const { a, b, c } = v;
        if (a + b <= c || a + c <= b || b + c <= a) {
          out.innerHTML = '<div class="error">هذه الأطوال لا تشكّل مثلثًا: مجموع أي ضلعين يجب أن يكون أكبر من الثالث.</div>';
          return;
        }
        const s = (a + b + c) / 2;
        area = Math.sqrt(s * (s - a) * (s - b) * (s - c));
        perim = a + b + c;
        extra = `نصف المحيط: <b>${fmt(s)}</b>`;
      } else {
        area = ((v.p + v.q) / 2) * v.h;
        extra = 'المحيط يحتاج أطوال الأضلاع الجانبية، لذلك لا يُحسب هنا';
      }

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} ${SHAPES[shape].name}</div>
          <div style="display:flex;gap:26px;flex-wrap:wrap">
            <div>
              <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr">${fmt(area)}</div>
              <div class="dim" style="font-size:12.5px">المساحة (وحدة مربعة)</div>
            </div>
            ${perim === null ? '' : `<div>
              <div style="font-size:30px;font-weight:700;line-height:1.3;direction:ltr">${fmt(perim)}</div>
              <div class="dim" style="font-size:12.5px">المحيط (وحدة طول)</div>
            </div>`}
          </div>
          <div class="r-stats">${extra ? `<span>${extra}</span>` : ''}</div>
        </div>`;
    }

    build();
  },
};
