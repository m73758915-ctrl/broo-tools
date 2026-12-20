import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 0) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

const ACTIVITY = [
  ['1.2', 'قليل الحركة (عمل مكتبي)'],
  ['1.375', 'نشاط خفيف (رياضة 1–3 أيام)'],
  ['1.55', 'نشاط متوسط (3–5 أيام)'],
  ['1.725', 'نشاط عالٍ (6–7 أيام)'],
  ['1.9', 'نشاط شديد (عمل بدني أو تدريب يومي)'],
];

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> بياناتك</div>
        <div class="seg" id="sex">
          <button type="button" data-v="m" class="is-active">ذكر</button>
          <button type="button" data-v="f">أنثى</button>
        </div>
        <div class="row-2" style="margin-top:16px">
          <div class="field">
            <label for="age">العمر (سنة)</label>
            <input id="age" type="number" inputmode="numeric" step="1" min="10" placeholder="مثال: 22">
          </div>
          <div class="field">
            <label for="w">الوزن (كغ)</label>
            <input id="w" type="number" inputmode="decimal" step="any" placeholder="مثال: 70">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="h">الطول (سم)</label>
            <input id="h" type="number" inputmode="decimal" step="any" placeholder="مثال: 175">
          </div>
          <div class="field">
            <label for="act">مستوى النشاط</label>
            <select id="act">
              ${ACTIVITY.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">الحساب بمعادلة Mifflin-St Jeor وهو تقدير تقريبي للبالغين الأصحاء، لا يغني عن استشارة أخصائي تغذية.</p>
      </section>`));

    const age = ws.querySelector('#age');
    const w = ws.querySelector('#w');
    const h = ws.querySelector('#h');
    const act = ws.querySelector('#act');
    const out = ws.querySelector('.out');
    let sex = 'm';

    ws.querySelectorAll('#sex button').forEach((btn) => {
      btn.onclick = () => {
        sex = btn.dataset.v;
        ws.querySelectorAll('#sex button').forEach((x) => x.classList.toggle('is-active', x === btn));
        run();
      };
    });

    function run() {
      const A = num(age.value);
      const W = num(w.value);
      const H = num(h.value);
      if (A === null || W === null || H === null) { out.replaceChildren(); return; }
      if (A <= 0 || W <= 0 || H <= 0) { out.innerHTML = '<div class="error">كل القيم يجب أن تكون أكبر من صفر.</div>'; return; }

      const bmr = 10 * W + 6.25 * H - 5 * A + (sex === 'm' ? 5 : -161);
      const tdee = bmr * Number(act.value);

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} حاجتك اليومية</div>
          <div style="font-size:32px;font-weight:700;color:#a9f4e4;line-height:1.2;direction:ltr;text-align:right">${fmt(tdee)} <span style="font-size:15px;color:#9fb4ae">سعرة/يوم</span></div>
          <div class="r-stats">
            <span>الاستقلاب الأساسي (BMR): <b>${fmt(bmr)}</b> سعرة</span>
            <span>مع نشاطك: <b>${fmt(tdee)}</b> سعرة</span>
          </div>
          <div style="margin-top:12px;overflow:auto">
            <table style="width:100%;border-collapse:collapse;font-size:13.5px">
              <tbody>
                <tr><td style="padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.06)">لخسارة الوزن (−0.5 كغ أسبوعيًا)</td><td style="padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.06);text-align:end"><b>${fmt(Math.max(1000, tdee - 500))}</b></td></tr>
                <tr><td style="padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.06)">للمحافظة على الوزن</td><td style="padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.06);text-align:end"><b>${fmt(tdee)}</b></td></tr>
                <tr><td style="padding:7px 8px">لزيادة الوزن (+0.3 كغ أسبوعيًا)</td><td style="padding:7px 8px;text-align:end"><b>${fmt(tdee + 300)}</b></td></tr>
              </tbody>
            </table>
          </div>
        </div>`;
    }

    [age, w, h].forEach((x) => x.addEventListener('input', run));
    act.addEventListener('change', run);
  },
};
