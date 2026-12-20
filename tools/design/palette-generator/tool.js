import { el, icon, copyText } from '/js/core/ui.js';

const toRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const toHsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
};
const fromHsl = (h, s, l) => {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return toHex(f(0) * 255, f(8) * 255, f(4) * 255);
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اللون الأساسي</div>
        <div class="row-2">
          <div class="field">
            <label for="base">اللون</label>
            <input type="color" id="base" value="#35e6c4" style="height:46px;padding:4px;cursor:pointer">
          </div>
          <div class="field">
            <label for="hex">أو اكتب القيمة</label>
            <input type="text" id="hex" value="#35e6c4" dir="ltr" spellcheck="false" style="font-family:ui-monospace,monospace">
          </div>
        </div>
        <div class="out-host"></div>
      </section>`));

    const base = ws.querySelector('#base');
    const hexInput = ws.querySelector('#hex');
    const host = ws.querySelector('.out-host');

    function render(hex) {
      const [r, g, b] = toRgb(hex);
      const [h, s, l] = toHsl(r, g, b);
      const groups = [
        ['درجات', [10, 25, 40, 55, 70, 85, 95].map((L) => fromHsl(h, s, L))],
        ['متجاورة', [-40, -20, 0, 20, 40].map((d) => fromHsl((h + d + 360) % 360, s, l))],
        ['متكاملة', [0, 90, 180, 270].map((d) => fromHsl((h + d) % 360, s, l))],
      ];
      host.innerHTML = `
        <div class="preview-box" style="background:${hex};margin-bottom:16px"></div>
        ${groups.map(([name, colors]) => `
          <div class="field" style="margin-bottom:14px">
            <label>${name}</label>
            <div class="swatches">${colors.map((c) => `<button class="swatch" data-hex="${c}" style="background:${c}" title="${c}"><span>${c}</span></button>`).join('')}</div>
          </div>`).join('')}
        <div class="field">
          <label>قيم اللون</label>
          <div class="kv">
            <span>HEX: <b dir="ltr">${hex}</b></span>
            <span>RGB: <b dir="ltr">${r}, ${g}, ${b}</b></span>
            <span>HSL: <b dir="ltr">${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%</b></span>
          </div>
        </div>
        <div class="actions"><button class="btn btn-primary" id="cpAll">نسخ كل الألوان</button></div>`;
      host.querySelectorAll('.swatch').forEach((sw) => { sw.onclick = () => copyText(sw.dataset.hex); });
      host.querySelector('#cpAll').onclick = () => copyText(groups.flatMap(([, cs]) => cs).join('\n'));
    }

    const sync = (hex) => {
      if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
      base.value = hex;
      hexInput.value = hex;
      render(hex);
    };
    base.addEventListener('input', (e) => sync(e.target.value));
    hexInput.addEventListener('input', (e) => sync(e.target.value.trim()));
    render(base.value);
  },
};
