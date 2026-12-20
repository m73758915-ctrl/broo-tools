import { el, icon, normalizeDigits } from '/js/core/ui.js';

const num = (v) => {
  const s = normalizeDigits(String(v ?? '')).replace(/[\s,٬]/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
};
const fmt = (n, d = 2) => (Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n) : '—');

const NISAB_GOLD_GRAMS = 85;

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الأموال التي تملكها</div>
        <div class="row-2">
          <div class="field">
            <label for="cash">النقود والأرصدة البنكية</label>
            <input id="cash" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 10000">
          </div>
          <div class="field">
            <label for="gold">قيمة الذهب</label>
            <input id="gold" type="number" inputmode="decimal" step="any" min="0" placeholder="القيمة لا الوزن">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="silver">قيمة الفضة</label>
            <input id="silver" type="number" inputmode="decimal" step="any" min="0" placeholder="0">
          </div>
          <div class="field">
            <label for="inv">الأسهم والصناديق والعملات</label>
            <input id="inv" type="number" inputmode="decimal" step="any" min="0" placeholder="0">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="owed">أموال لك عند الناس</label>
            <input id="owed" type="number" inputmode="decimal" step="any" min="0" placeholder="ديون لك على غيرك">
          </div>
          <div class="field">
            <label for="debt">ديون عليك تُدفع الآن</label>
            <input id="debt" type="number" inputmode="decimal" step="any" min="0" placeholder="0">
          </div>
        </div>
        <div class="panel-title" style="margin-top:18px"><span class="step">٢</span> النصاب</div>
        <div class="field">
          <label for="gp">سعر غرام الذهب الآن</label>
          <input id="gp" type="number" inputmode="decimal" step="any" min="0" placeholder="مثال: 60">
        </div>
        <div class="out"></div>
        <p class="hint" style="margin-top:14px">النصاب هنا محسوب على ٨٥ غرامًا من الذهب. المال الذي بلغ النصاب وحال عليه الحول (سنة هجرية) تجب فيه الزكاة ٢٫٥٪. الحالات الخاصة كالذهب المستعمل وعروض التجارة تحتاج فتوى.</p>
      </section>`));

    const ids = ['cash', 'gold', 'silver', 'inv', 'owed', 'debt', 'gp'];
    const f = {};
    ids.forEach((id) => { f[id] = ws.querySelector('#' + id); });
    const out = ws.querySelector('.out');

    function run() {
      const v = {};
      let any = false;
      for (const id of ids) {
        v[id] = num(f[id].value);
        if (v[id] !== null && v[id] !== 0) any = true;
      }
      if (!any) { out.replaceChildren(); return; }
      for (const id of ids) {
        if (v[id] === null) v[id] = 0;
        if (v[id] < 0) { out.innerHTML = '<div class="error">لا تُدخل قيمًا سالبة.</div>'; return; }
      }

      const assets = v.cash + v.gold + v.silver + v.inv + v.owed;
      const wealth = assets - v.debt;
      const nisab = v.gp > 0 ? NISAB_GOLD_GRAMS * v.gp : null;
      const due = nisab !== null && wealth >= nisab;

      if (wealth <= 0) {
        out.innerHTML = '<div class="result"><div class="r-head">لا زكاة</div><div class="r-stats"><span>الديون تغطي أموالك، فلا مال زائد تجب فيه الزكاة.</span></div></div>';
        return;
      }

      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} ${due ? 'الزكاة المستحقة' : 'لم يبلغ النصاب'}</div>
          <div style="font-size:32px;font-weight:700;color:${due ? '#a9f4e4' : '#f0dcb4'};line-height:1.3;direction:ltr;text-align:right">${fmt(due ? wealth * 0.025 : 0)}</div>
          <div class="r-stats">
            <span>مجموع الأموال الزكوية: <b>${fmt(assets)}</b></span>
            <span>الديون المخصومة: <b>${fmt(v.debt)}</b></span>
            <span>المال الخاضع للزكاة: <b>${fmt(wealth)}</b></span>
            <span>النصاب (٨٥ غرام ذهب): <b>${nisab === null ? 'أدخل سعر الغرام' : fmt(nisab)}</b></span>
            ${nisab === null ? '' : due
              ? `<span>مالك يزيد على النصاب بـ <b>${fmt(wealth - nisab)}</b>، فتجب الزكاة ٢٫٥٪</span>`
              : `<span>تحتاج <b>${fmt(nisab - wealth)}</b> إضافية ليبلغ مالك النصاب</span>`}
          </div>
        </div>`;
    }

    ids.forEach((id) => f[id].addEventListener('input', run));
  },
};
