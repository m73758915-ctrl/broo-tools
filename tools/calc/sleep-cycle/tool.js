import { el, icon } from '/js/core/ui.js';

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (mins) => {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> عندك وقت الاستيقاظ أو وقت النوم؟</div>
        <div class="seg" id="mode">
          <button type="button" data-m="wake" class="is-active">وقت الاستيقاظ معروف</button>
          <button type="button" data-m="bed">وقت النوم معروف</button>
        </div>
        <div class="field" style="margin-top:18px">
          <label for="t" id="tlab">وقت الاستيقاظ</label>
          <input id="t" type="time" step="60" value="07:00">
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">الحساب على دورة نوم ٩٠ دقيقة، مع ١٥ دقيقة للدخول في النوم. أربع إلى ست دورات هو المدى المعتاد للراحة الكاملة.</p>
      </section>`));

    const modeBar = ws.querySelector('#mode');
    const t = ws.querySelector('#t');
    const tlab = ws.querySelector('#tlab');
    const out = ws.querySelector('.out');
    let mode = 'wake';

    modeBar.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        mode = b.dataset.m;
        modeBar.querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
        tlab.textContent = mode === 'wake' ? 'وقت الاستيقاظ' : 'وقت النوم';
        run();
      };
    });

    function run() {
      if (!t.value) { out.replaceChildren(); return; }
      const [h, m] = t.value.split(':').map(Number);
      const at = h * 60 + m;
      const cycles = [6, 5, 4];

      const rows = cycles.map((c) => {
        const dur = c * 90 + 15;
        const target = mode === 'wake' ? at - dur : at + dur;
        return { c, dur, target };
      });

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} ${mode === 'wake' ? 'أوقات النوم المقترحة' : 'أوقات الاستيقاظ المقترحة'}</div>
          <div class="r-stats">
            ${rows.map((r) => `<span>${r.c} دورات (${Math.floor(r.dur / 60)} س ${r.dur % 60} د): <b>${hhmm(r.target)}</b>${r.c === 5 ? ' — الأكثر شيوعًا' : ''}</span>`).join('')}
          </div>
          <div class="r-stats">
            <span>وقتك الذي أدخلته: <b>${hhmm(at)}</b></span>
            <span>الأوقات محسوبة على ساعة اليوم نفسه؛ إن تجاوزت منتصف الليل فاليوم السابق أو التالي حسب الحالة.</span>
          </div>
        </div>`;
    }

    t.addEventListener('input', run);
    run();
  },
};
