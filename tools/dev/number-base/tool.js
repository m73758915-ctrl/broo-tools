import { el, icon, toast, normalizeDigits } from '/js/core/ui.js';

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

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

/** نص بأي أساس ← BigInt (مع إشارة سالبة). */
function parseBase(str, base) {
  let s = str.trim().toLowerCase().replace(/[\s_]/g, '');
  let neg = false;
  if (s.startsWith('-')) { neg = true; s = s.slice(1); }
  if (!s) throw new Error('empty');
  if (s.startsWith('0x')) { base = 16; s = s.slice(2); }
  else if (s.startsWith('0b')) { base = 2; s = s.slice(2); }
  else if (s.startsWith('0o')) { base = 8; s = s.slice(2); }
  const B = BigInt(base);
  let out = 0n;
  for (const ch of s) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= base) throw new Error('bad');
    out = out * B + BigInt(d);
  }
  return neg ? -out : out;
}

function toBase(value, base) {
  if (value === 0n) return '0';
  const neg = value < 0n;
  let v = neg ? -value : value;
  const B = BigInt(base);
  let out = '';
  while (v > 0n) {
    out = DIGITS[Number(v % B)] + out;
    v = v / B;
  }
  return (neg ? '-' : '') + out;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> العدد وأساسه</div>
        <div class="row-2">
          <div class="field">
            <label for="in">العدد</label>
            <input type="text" id="in" dir="ltr" placeholder="255">
          </div>
          <div class="field">
            <label for="base">أساس المُدخل</label>
            <select id="base">
              <option value="10" selected>عشري (10)</option>
              <option value="2">ثنائي (2)</option>
              <option value="8">ثماني (8)</option>
              <option value="16">ست عشري (16)</option>
              <option value="custom">أساس آخر…</option>
            </select>
          </div>
        </div>
        <div class="field" id="custom-wrap" hidden>
          <label for="custom">الأساس المخصّص (من 2 إلى 36)</label>
          <input type="number" id="custom" min="2" max="36" value="32" inputmode="numeric">
        </div>
        <div class="err-host"></div>
        <div class="out-host" style="margin-top:14px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), errHost = $('.err-host'), outHost = $('.out-host');

    function rows(items) {
      outHost.replaceChildren();
      const box = el('<div class="panel" style="padding:6px 0"></div>');
      items.forEach(([name, value]) => {
        const row = el(`
          <div class="frow" style="border:0;background:transparent;padding:10px 14px">
            <span class="f-ico">${icon('calc', 16)}</span>
            <div class="f-main">
              <div class="f-meta"><span>${name}</span></div>
              <div class="f-name" dir="ltr" style="font-family:ui-monospace,monospace;white-space:normal;word-break:break-all">${value}</div>
            </div>
            <div class="f-actions"><button class="btn btn-ghost btn-sm" type="button">نسخ</button></div>
          </div>`);
        row.querySelector('button').onclick = () => copyText(row.querySelector('.f-name').textContent);
        box.appendChild(row);
      });
      outHost.appendChild(box);
    }

    function convert() {
      errHost.replaceChildren();
      const raw = normalizeDigits(input.value).trim();
      if (!raw) { outHost.replaceChildren(); return; }
      const sel = $('#base').value;
      const base = sel === 'custom' ? Math.min(36, Math.max(2, parseInt(normalizeDigits($('#custom').value), 10) || 10)) : Number(sel);
      let value;
      try {
        value = parseBase(raw, base);
      } catch (_) {
        outHost.replaceChildren();
        errHost.replaceChildren(el(`<div class="error">العدد غير صالح للأساس ${base}. استخدم الأرقام والحروف المسموحة فقط (0-9 ثم a-z).</div>`));
        return;
      }
      const binary = toBase(value, 2);
      const grouped = binary.replace(/^(-?)/, '').replace(/\B(?=(\d{4})+(?!\d))/g, ' ');
      rows([
        ['ثنائي (2)', (value < 0n ? '-' : '') + grouped],
        ['ثماني (8)', toBase(value, 8)],
        ['عشري (10)', toBase(value, 10)],
        ['ست عشري (16)', toBase(value, 16)],
        ['الأساس المطلوب (' + base + ')', toBase(value, base)],
      ]);
    }

    input.addEventListener('input', convert);
    $('#base').onchange = () => {
      $('#custom-wrap').hidden = $('#base').value !== 'custom';
      convert();
    };
    $('#custom').oninput = convert;
    input.value = '255';
    convert();
  },
};
