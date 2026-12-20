import { el, icon } from '/js/core/ui.js';

const fmt = (n, d = 2) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

function parseTime(v) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || ''));
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الوقتان</div>
        <div class="row-2">
          <div class="field">
            <label for="from">من الساعة</label>
            <input id="from" type="time" value="08:00">
          </div>
          <div class="field">
            <label for="to">إلى الساعة</label>
            <input id="to" type="time" value="15:30">
          </div>
        </div>
        <div class="field">
          <label style="display:flex;align-items:center;gap:9px;cursor:pointer">
            <input id="night" type="checkbox" style="width:auto" checked>
            <span>إذا كان وقت النهاية قبل البداية، احسبه في اليوم التالي</span>
          </label>
        </div>
        <div class="out"></div>
      </section>`));

    const f = ws.querySelector('#from');
    const t = ws.querySelector('#to');
    const night = ws.querySelector('#night');
    const out = ws.querySelector('.out');

    function run() {
      const a = parseTime(f.value);
      const b = parseTime(t.value);
      if (a === null || b === null) { out.replaceChildren(); return; }

      let diff = b - a;
      let nextDay = false;
      if (diff < 0) {
        if (!night.checked) {
          out.innerHTML = '<div class="error">وقت النهاية قبل وقت البداية. فعّل خيار «اليوم التالي» أو صحّح الأوقات.</div>';
          return;
        }
        diff += 24 * 60;
        nextDay = true;
      }

      const h = Math.floor(diff / 60);
      const m = diff % 60;
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} المدة</div>
          <div style="font-size:30px;font-weight:700;color:#a9f4e4;line-height:1.3">
            ${h ? `${fmt(h)} ساعة` : ''}${h && m ? ' و' : ''}${m || !h ? `${fmt(m)} دقيقة` : ''}
          </div>
          <div class="r-stats">
            <span>بالصيغة: <b style="direction:ltr;display:inline-block">${h}:${String(m).padStart(2, '0')}</b></span>
            <span>بالساعات العشرية: <b>${fmt(diff / 60, 2)}</b> ساعة</span>
            <span>مجموع الدقائق: <b>${fmt(diff)}</b></span>
            ${nextDay ? '<span>المدة تمتد إلى اليوم التالي</span>' : ''}
          </div>
        </div>`;
    }

    f.addEventListener('input', run);
    t.addEventListener('input', run);
    night.addEventListener('change', run);
    run();
  },
};
