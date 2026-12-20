import { el, icon, esc, toast, fmtInt } from '/js/core/ui.js';

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast('تم النسخ.', 'ok'), () => toast('تعذّر النسخ.', 'err'));
  }
}

const UNITS = [
  ['bit', 'بت', 1],
  ['byte', 'بايت', 8],
  ['KB', 'كيلوبايت (١٠٠٠ بايت)', 8000],
  ['KiB', 'كيبي بايت (١٠٢٤ بايت)', 8192],
  ['MB', 'ميغابايت', 8e6],
  ['MiB', 'ميبي بايت', 8 * Math.pow(2, 20)],
  ['GB', 'غيغابايت', 8e9],
  ['GiB', 'جيبي بايت', 8 * Math.pow(2, 30)],
  ['TB', 'تيرابايت', 8e12],
  ['TiB', 'تيبي بايت', 8 * Math.pow(2, 40)],
];

const fmtNum = (n) => {
  if (!isFinite(n)) return '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-6) return n.toExponential(4).replace('e', ' × 10^');
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: abs >= 100 ? 2 : abs >= 1 ? 4 : 6 }).format(n);
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> القيمة والوحدة</div>
        <div class="row-2">
          <div class="field">
            <label for="val">القيمة</label>
            <input type="text" id="val" dir="ltr" value="1" inputmode="decimal" style="font-family:ui-monospace,monospace;font-size:17px">
          </div>
          <div class="field">
            <label for="unit">الوحدة</label>
            <select id="unit"></select>
          </div>
        </div>
        <div class="err-host"></div>
        <div class="kv" id="summary" style="margin-top:6px"></div>
        <div id="table" class="info-grid" style="margin-top:16px"></div>
        <div class="notice" style="margin-top:18px">
          <b>الفرق باختصار:</b> الوحدات العشرية (KB, MB, GB) تعتمد على ١٠٠٠، وهي ما تستخدمه الشركات في التخزين والشبكات.
          الوحدات الثنائية (KiB, MiB, GiB) تعتمد على ١٠٢٤، وهي ما يعرضه نظام التشغيل غالبًا.
          لذلك قرص «١ تيرابايت» يظهر في ويندوز بحجم يقارب ٩٣١ غيغابايت.
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const val = $('#val'), unitSel = $('#unit'), table = $('#table'), summary = $('#summary'), errHost = $('.err-host');

    UNITS.forEach(([id, label]) => {
      const o = el(`<option value="${id}" ${id === 'GB' ? 'selected' : ''}>${esc(label)}</option>`);
      unitSel.appendChild(o);
    });

    function run() {
      errHost.replaceChildren();
      const raw = val.value.trim().replace(/,/g, '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
      const n = Number(raw);
      if (!raw || !isFinite(n)) {
        table.replaceChildren();
        summary.textContent = '';
        errHost.replaceChildren(el('<div class="error">أدخل رقمًا صالحًا.</div>'));
        return;
      }
      if (n < 0) { errHost.replaceChildren(el('<div class="error">الحجم لا يكون سالبًا.</div>')); return; }
      const unit = UNITS.find((u) => u[0] === unitSel.value);
      const bits = n * unit[2];

      table.replaceChildren();
      UNITS.forEach(([id, label, factor]) => {
        const v = bits / factor;
        const card = el(`
          <div class="info-card" style="cursor:pointer" title="نسخ القيمة">
            <div class="dim" style="font-size:12.5px">${esc(label)}</div>
            <div dir="ltr" style="font-size:17px;font-weight:600;margin-top:4px;font-family:ui-monospace,monospace;word-break:break-all">${esc(fmtNum(v))} <span class="dim" style="font-size:12px">${esc(id)}</span></div>
          </div>`);
        card.onclick = () => copyText(fmtNum(v) + ' ' + id);
        table.appendChild(card);
      });

      const bytes = bits / 8;
      summary.innerHTML = `<span>بالبت: <b dir="ltr">${esc(fmtNum(bits))}</b></span>
        <span>بالبايت: <b dir="ltr">${esc(fmtNum(bytes))}</b></span>
        <span>بالبايت (عدد صحيح): <b dir="ltr">${esc(fmtInt(Math.round(bytes)))}</b></span>`;
    }

    val.addEventListener('input', run);
    unitSel.onchange = run;
    run();
  },
};
