import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : null;
};
const fmt = (n, d = 3) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

const SHAPES = {
  cube: { name: 'مكعب', fields: [['a', 'طول الحرف']] },
  box: { name: 'متوازي مستطيلات', fields: [['l', 'الطول'], ['w', 'العرض'], ['h', 'الارتفاع']] },
  sphere: { name: 'كرة', fields: [['r', 'نصف القطر']] },
  cylinder: { name: 'أسطوانة', fields: [['r', 'نصف القاعدة'], ['h', 'الارتفاع']] },
  cone: { name: 'مخروط', fields: [['r', 'نصف القاعدة'], ['h', 'الارتفاع']] },
  pyramid: { name: 'هرم رباعي', fields: [['a', 'ضلع القاعدة'], ['h', 'الارتفاع']] },
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> المجسم</div>
        <div class="seg" id="shape">
          ${Object.entries(SHAPES).map(([k, s], i) => `<button type="button" data-s="${k}" class="${i === 0 ? 'is-active' : ''}">${s.name}</button>`).join('')}
        </div>
        <div id="fields" class="row-2" style="margin-top:18px"></div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">الحجم بالوحدة المكعبة، ومساحة السطح بالوحدة المربعة، حسب الوحدة التي تُدخل بها الأطوال (سم، م، …).</p>
      </section>`));

    const shapeBar = ws.querySelector('#shape');
    const fields = ws.querySelector('#fields');
    const out = ws.querySelector('.out');
    let shape = 'cube';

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

    function run() {
      const v = {};
      fields.querySelectorAll('.shp').forEach((i) => { v[i.dataset.k] = num(i.value); });
      const need = SHAPES[shape].fields.map(([k]) => k);
      if (need.some((k) => v[k] === null)) { out.replaceChildren(); return; }
      if (need.some((k) => v[k] <= 0)) { out.innerHTML = '<div class="error">كل الأطوال يجب أن تكون أكبر من صفر.</div>'; return; }

      let vol = 0;
      let surf = 0;
      let extra = '';

      if (shape === 'cube') {
        vol = Math.pow(v.a, 3);
        surf = 6 * v.a * v.a;
        extra = `القطر الداخلي: <b>${fmt(v.a * Math.sqrt(3))}</b>`;
      } else if (shape === 'box') {
        vol = v.l * v.w * v.h;
        surf = 2 * (v.l * v.w + v.l * v.h + v.w * v.h);
        extra = `القطر الداخلي: <b>${fmt(Math.sqrt(v.l * v.l + v.w * v.w + v.h * v.h))}</b>`;
      } else if (shape === 'sphere') {
        vol = (4 / 3) * Math.PI * Math.pow(v.r, 3);
        surf = 4 * Math.PI * v.r * v.r;
        extra = `القطر: <b>${fmt(2 * v.r)}</b>`;
      } else if (shape === 'cylinder') {
        vol = Math.PI * v.r * v.r * v.h;
        surf = 2 * Math.PI * v.r * (v.r + v.h);
        extra = `مساحة الجانب فقط: <b>${fmt(2 * Math.PI * v.r * v.h)}</b>`;
      } else if (shape === 'cone') {
        const slant = Math.hypot(v.r, v.h);
        vol = (Math.PI * v.r * v.r * v.h) / 3;
        surf = Math.PI * v.r * (v.r + slant);
        extra = `الارتفاع الجانبي (المائل): <b>${fmt(slant)}</b>`;
      } else {
        const slant = Math.hypot(v.h, v.a / 2);
        vol = (v.a * v.a * v.h) / 3;
        surf = v.a * v.a + 2 * v.a * slant;
        extra = `ارتفاع الوجه المائل: <b>${fmt(slant)}</b>`;
      }

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} ${SHAPES[shape].name}</div>
          <div style="display:flex;gap:26px;flex-wrap:wrap">
            <div>
              <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr">${fmt(vol)}</div>
              <div class="dim" style="font-size:12.5px">الحجم (وحدة مكعبة)</div>
            </div>
            <div>
              <div style="font-size:30px;font-weight:700;line-height:1.3;direction:ltr">${fmt(surf)}</div>
              <div class="dim" style="font-size:12.5px">مساحة السطح (وحدة مربعة)</div>
            </div>
          </div>
          <div class="r-stats">${extra ? `<span>${extra}</span>` : ''}</div>
        </div>`;
    }

    build();
  },
};
