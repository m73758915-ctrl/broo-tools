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

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اللون</div>
        <div class="row-2">
          <div class="field">
            <label for="pick">اختر لونًا</label>
            <input type="color" id="pick" value="#35e6c4" style="height:52px;padding:4px;cursor:pointer">
          </div>
          <div class="field">
            <label for="hex">قيمة HEX</label>
            <input type="text" id="hex" value="#35e6c4" dir="ltr" spellcheck="false" style="font-family:ui-monospace,monospace">
          </div>
        </div>
        <div class="out-host"></div>
      </section>`));

    const pick = ws.querySelector('#pick');
    const hexIn = ws.querySelector('#hex');
    const host = ws.querySelector('.out-host');

    function render(hex) {
      const [r, g, b] = toRgb(hex);
      const [h, s, l] = toHsl(r, g, b);
      const shades = [95, 85, 70, 55, 40, 25, 12].map((L) => {
        const k = L / 100;
        return toHex(
          Math.round(255 * k + r * (1 - k)),
          Math.round(255 * k + g * (1 - k)),
          Math.round(255 * k + b * (1 - k)),
        );
      });
      host.innerHTML = `
        <div class="preview-box" style="background:${hex};margin-bottom:16px"></div>
        <div class="info-table">
          <div class="info-row"><span>HEX</span><b dir="ltr">${hex}</b></div>
          <div class="info-row"><span>RGB</span><b dir="ltr">rgb(${r}, ${g}, ${b})</b></div>
          <div class="info-row"><span>HSL</span><b dir="ltr">hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)</b></div>
        </div>
        <div class="field" style="margin-top:16px">
          <label>درجات أفتح وأغمق</label>
          <div class="swatches">${shades.map((c) => `<button class="swatch" data-hex="${c}" style="background:${c}" title="${c}"><span>${c}</span></button>`).join('')}</div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="cpHex">نسخ HEX</button>
          <button class="btn btn-ghost" id="cpRgb">نسخ RGB</button>
          <button class="btn btn-ghost" id="cpHsl">نسخ HSL</button>
        </div>`;
      host.querySelectorAll('.swatch').forEach((sw) => { sw.onclick = () => copyText(sw.dataset.hex); });
      host.querySelector('#cpHex').onclick = () => copyText(hex);
      host.querySelector('#cpRgb').onclick = () => copyText(`rgb(${r}, ${g}, ${b})`);
      host.querySelector('#cpHsl').onclick = () => copyText(`hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`);
    }

    const sync = (hex) => {
      if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
      pick.value = hex; hexIn.value = hex; render(hex);
    };
    pick.addEventListener('input', (e) => sync(e.target.value));
    hexIn.addEventListener('input', (e) => sync(e.target.value.trim()));
    render(pick.value);
  },
};
