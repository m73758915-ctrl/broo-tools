import { el, icon, toast } from '/js/core/ui.js';

function copyText(text) {
  if (!text) { toast('لا يوجد نص لنسخه.', 'err'); return; }
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast('تم النسخ.', 'ok'), () => toast('تعذّر النسخ.', 'err'));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('تم النسخ.', 'ok'); } catch (_) { toast('تعذّر النسخ.', 'err'); }
    ta.remove();
  }
}

const NAMED = {
  black: [0, 0, 0], white: [255, 255, 255], red: [255, 0, 0], green: [0, 128, 0], blue: [0, 0, 255],
  yellow: [255, 255, 0], orange: [255, 165, 0], purple: [128, 0, 128], gray: [128, 128, 128], grey: [128, 128, 128],
  teal: [0, 128, 128], navy: [0, 0, 128], maroon: [128, 0, 0], olive: [128, 128, 0], lime: [0, 255, 0],
  aqua: [0, 255, 255], cyan: [0, 255, 255], fuchsia: [255, 0, 255], magenta: [255, 0, 255], silver: [192, 192, 192],
  gold: [255, 215, 0], pink: [255, 192, 203], brown: [165, 42, 42], beige: [245, 245, 220], indigo: [75, 0, 130],
};

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s /= 100; l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb;
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return rgb.map((v) => Math.round((v + m) * 255));
}

function parse(input) {
  const s = String(input).trim().toLowerCase();
  if (!s) return null;
  if (NAMED[s]) return { r: NAMED[s][0], g: NAMED[s][1], b: NAMED[s][2], a: 1 };
  let m = s.match(/^#?([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }
  m = s.match(/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) {
    const num = (v, max) => (v.endsWith('%') ? (parseFloat(v) / 100) * max : parseFloat(v));
    return {
      r: clamp(Math.round(num(m[1], 255)), 0, 255),
      g: clamp(Math.round(num(m[2], 255)), 0, 255),
      b: clamp(Math.round(num(m[3], 255)), 0, 255),
      a: m[4] === undefined ? 1 : clamp(m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]), 0, 1),
    };
  }
  m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) {
    const [r, g, b] = hslToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
    return { r, g, b, a: m[4] === undefined ? 1 : clamp(m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]), 0, 1) };
  }
  return null;
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

const luminance = ({ r, g, b }) => {
  const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a, b) => {
  const l1 = luminance(a), l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

const hx = (n) => n.toString(16).padStart(2, '0');

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> أدخل اللون</div>
        <div class="row-2">
          <div class="field">
            <label for="in">اللون بأي صيغة</label>
            <input type="text" id="in" dir="ltr" spellcheck="false" placeholder="#35e6c4 أو rgb(53,230,196) أو hsl(168,78%,55%)" value="#35e6c4">
          </div>
          <div class="field">
            <label for="pick">أو اختر من لوحة الألوان</label>
            <input type="color" id="pick" value="#35e6c4" style="height:46px;padding:4px;cursor:pointer">
          </div>
        </div>
        <div class="err-host"></div>
        <div class="out-host"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), pick = $('#pick'), outHost = $('.out-host'), errHost = $('.err-host');

    function render(c) {
      const hex6 = '#' + hx(c.r) + hx(c.g) + hx(c.b);
      const alpha = c.a < 1 ? Math.round(c.a * 100) / 100 : 1;
      const hex8 = hex6 + hx(Math.round(c.a * 255));
      const [h, s, l] = rgbToHsl(c.r, c.g, c.b);
      const rgbCss = alpha < 1 ? `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})` : `rgb(${c.r}, ${c.g}, ${c.b})`;
      const hslCss = alpha < 1 ? `hsla(${h}, ${s}%, ${l}%, ${alpha})` : `hsl(${h}, ${s}%, ${l}%)`;
      const cw = contrast(c, { r: 255, g: 255, b: 255 });
      const cb = contrast(c, { r: 0, g: 0, b: 0 });
      const rows = [
        ['HEX', hex6],
        ['HEX مع الشفافية', hex8],
        ['RGB', rgbCss],
        ['HSL', hslCss],
        ['القنوات', `${c.r} / ${c.g} / ${c.b}`],
      ];
      outHost.replaceChildren();
      const box = el(`
        <div>
          <div style="display:flex;gap:14px;align-items:center;margin:6px 0 16px">
            <div style="width:74px;height:74px;border-radius:16px;border:1px solid var(--line-strong);background:${hex6};box-shadow:0 10px 30px -12px rgba(0,0,0,.9)"></div>
            <div>
              <div style="font-size:20px;font-weight:600" dir="ltr">${hex6}</div>
              <div class="dim" style="font-size:13px">التباين مع الأبيض ${cw.toFixed(2)} — مع الأسود ${cb.toFixed(2)}</div>
            </div>
          </div>
          <div class="panel" style="padding:6px 0"></div>
        </div>`);
      const list = box.querySelector('.panel');
      rows.forEach(([name, value]) => {
        const row = el(`
          <div class="frow" style="border:0;background:transparent;padding:10px 14px">
            <span class="f-ico">${icon('image', 16)}</span>
            <div class="f-main">
              <div class="f-meta"><span>${name}</span></div>
              <div class="f-name" dir="ltr" style="font-family:ui-monospace,monospace">${value}</div>
            </div>
            <div class="f-actions"><button class="btn btn-ghost btn-sm" type="button">نسخ</button></div>
          </div>`);
        row.querySelector('button').onclick = () => copyText(value);
        list.appendChild(row);
      });
      outHost.appendChild(box);
    }

    function run() {
      errHost.replaceChildren();
      const c = parse(input.value);
      if (!c) {
        outHost.replaceChildren();
        if (input.value.trim()) errHost.replaceChildren(el('<div class="error">لم نتعرف على اللون. جرّب مثلًا: #35e6c4 أو rgb(53, 230, 196) أو hsl(168, 78%, 55%).</div>'));
        return;
      }
      pick.value = '#' + hx(c.r) + hx(c.g) + hx(c.b);
      render(c);
    }

    input.addEventListener('input', run);
    pick.addEventListener('input', () => { input.value = pick.value; run(); });
    run();
  },
};
