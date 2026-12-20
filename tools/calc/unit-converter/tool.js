import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 6) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

// كل وحدة = كم من الوحدة الأساسية
const SETS = {
  length: {
    name: 'الطول',
    base: 'متر',
    units: [
      ['mm', 'مليمتر', 0.001], ['cm', 'سنتيمتر', 0.01], ['m', 'متر', 1], ['km', 'كيلومتر', 1000],
      ['in', 'إنش', 0.0254], ['ft', 'قدم', 0.3048], ['yd', 'ياردة', 0.9144], ['mi', 'ميل', 1609.344],
    ],
  },
  weight: {
    name: 'الوزن',
    base: 'غرام',
    units: [
      ['mg', 'مليغرام', 0.001], ['g', 'غرام', 1], ['kg', 'كيلوغرام', 1000], ['ton', 'طن', 1000000],
      ['oz', 'أونصة', 28.349523125], ['lb', 'باوند', 453.59237],
    ],
  },
  area: {
    name: 'المساحة',
    base: 'متر مربع',
    units: [
      ['cm2', 'سنتيمتر مربع', 0.0001], ['m2', 'متر مربع', 1], ['km2', 'كيلومتر مربع', 1000000],
      ['dunum', 'دونم', 1000], ['hectare', 'هكتار', 10000], ['ft2', 'قدم مربع', 0.09290304], ['acre', 'أكر', 4046.8564224],
    ],
  },
  volume: {
    name: 'الحجم',
    base: 'لتر',
    units: [
      ['ml', 'مليلتر', 0.001], ['l', 'لتر', 1], ['m3', 'متر مكعب', 1000],
      ['cup', 'كوب', 0.2365882365], ['pint', 'باينت', 0.473176473], ['gal', 'غالون', 3.785411784],
    ],
  },
  speed: {
    name: 'السرعة',
    base: 'متر/ثانية',
    units: [
      ['ms', 'متر في الثانية', 1], ['kmh', 'كيلومتر في الساعة', 0.2777777778],
      ['mph', 'ميل في الساعة', 0.44704], ['knot', 'عقدة', 0.5144444444],
    ],
  },
  temp: {
    name: 'الحرارة',
    base: 'سيلسيوس',
    units: [['c', 'سيلسيوس °C', 1], ['f', 'فهرنهايت °F', 1], ['k', 'كلفن K', 1]],
  },
};

const toBase = (set, key, v) => {
  if (set === 'temp') {
    if (key === 'c') return v;
    if (key === 'f') return (v - 32) * 5 / 9;
    return v - 273.15;
  }
  return v * SETS[set].units.find((u) => u[0] === key)[2];
};
const fromBase = (set, key, v) => {
  if (set === 'temp') {
    if (key === 'c') return v;
    if (key === 'f') return v * 9 / 5 + 32;
    return v + 273.15;
  }
  return v / SETS[set].units.find((u) => u[0] === key)[2];
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> نوع الوحدة</div>
        <div class="seg" id="cat">
          ${Object.entries(SETS).map(([k, s], i) => `<button type="button" data-c="${k}" class="${i === 0 ? 'is-active' : ''}">${s.name}</button>`).join('')}
        </div>
        <div class="field" style="margin-top:18px">
          <label for="val">القيمة</label>
          <input id="val" type="number" inputmode="decimal" step="any" placeholder="مثال: 12">
        </div>
        <div class="row-2">
          <div class="field">
            <label for="from">من وحدة</label>
            <select id="from"></select>
          </div>
          <div class="field">
            <label for="to">إلى وحدة</label>
            <select id="to"></select>
          </div>
        </div>
        <div class="out"></div>
      </section>`));

    const cat = ws.querySelector('#cat');
    const from = ws.querySelector('#from');
    const to = ws.querySelector('#to');
    const val = ws.querySelector('#val');
    const out = ws.querySelector('.out');
    let set = 'length';

    function fillUnits() {
      const opts = SETS[set].units.map((u) => `<option value="${u[0]}">${u[1]}</option>`).join('');
      from.innerHTML = opts;
      to.innerHTML = opts;
      if (SETS[set].units.length > 1) to.selectedIndex = 1;
      run();
    }

    cat.querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        set = btn.dataset.c;
        cat.querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === btn));
        fillUnits();
      };
    });

    function run() {
      const v = num(val.value);
      if (v === null) { out.replaceChildren(); return; }
      const res = fromBase(set, to.value, toBase(set, from.value, v));
      const src = SETS[set].units.find((u) => u[0] === from.value);
      const dst = SETS[set].units.find((u) => u[0] === to.value);
      const rev = fromBase(set, from.value, toBase(set, to.value, 1));
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} النتيجة</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3;direction:ltr;text-align:right">${fmt(res, 8)}</div>
          <div class="r-stats">
            <span><b>${fmt(v, 8)}</b> ${src[1]} = <b>${fmt(res, 8)}</b> ${dst[1]}</span>
            <span>1 ${dst[1]} = <b>${fmt(rev, 8)}</b> ${src[1]}</span>
          </div>
        </div>`;
    }

    from.addEventListener('change', run);
    to.addEventListener('change', run);
    val.addEventListener('input', run);
    fillUnits();
  },
};
