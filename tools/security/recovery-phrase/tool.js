import { el, icon, copyText } from '/js/core/ui.js';

/* 128 كلمة عربية بسيطة — للاسترداد المحلي فقط (ليست قائمة BIP39). */
const WORDS = ('نهر جبل قمر شمس بحر نجمة غيمة مطر ريح نار تراب حجر شجرة ورد عشب طير سمك أسد نمر فيل حصان قطة كلب ذئب ثعلب أرنب نحلة نملة عنكبوت فراشة صقر بومة دلفين حوت سلحفاة ضفدع ثعبان سحلية قنفذ غزال بقرة خروف ماعز دجاجة بطة أوزة حمامة غراب بلبل عصفور طاووس نعامة ببغاء قرد زرافة دب باندا كوالا قنفذ وطواط عقاب صقر نسيم عطر زهر ياسمين نرجس خزامى ريحان مرمر ياقوت زمرد لؤلؤ فيروز عقيق ذهب فضة نحاس حديد خشب قطن حرير صوف كتان ورق قلم حبر دفتر كتاب صفحة سطر حرف كلمة جملة فقرة نص قصة شعر بيت باب نافذة سقف غرفة مطبخ حديقة ساحة درج سلم مفتاح قفل صندوق كرسي طاولة سرير وسادة بطانية مصباح ساعة مرآة').split(/\s+/);

function pickWords(n) {
  const out = [];
  const seen = new Set();
  while (out.length < n) {
    const r = crypto.getRandomValues(new Uint32Array(1))[0] % WORDS.length;
    if (seen.has(r)) continue;
    seen.add(r);
    out.push(WORDS[r]);
  }
  return out;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الإعدادات</div>
        <div class="row-2">
          <div class="field">
            <label>عدد الكلمات</label>
            <div class="seg" id="len">
              <button data-n="12" class="is-active">١٢ كلمة</button>
              <button data-n="24">٢٤ كلمة</button>
            </div>
          </div>
          <div class="field">
            <label for="count">عدد العبارات</label>
            <input type="number" id="count" value="1" min="1" max="10" inputmode="numeric">
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('bolt', 18)} توليد العبارة</button>
          <button class="btn btn-ghost" id="copyAll">نسخ الكل</button>
        </div>
        <div class="notice" style="margin-top:14px">عبارة استرداد محلية للاستخدام الشخصي. ليست متوافقة مع محافظ العملات الرقمية (BIP39)، ولا تُستخدم لاسترداد أموال.</div>
        <div class="out-host" style="margin-top:16px"></div>
      </section>`));

    let n = 12, current = [];
    ws.querySelectorAll('#len button').forEach((b) => {
      b.onclick = () => { n = Number(b.dataset.n); ws.querySelectorAll('#len button').forEach((x) => x.classList.toggle('is-active', x === b)); };
    });

    function render() {
      const count = Math.max(1, Math.min(10, Number(ws.querySelector('#count').value) || 1));
      current = Array.from({ length: count }, () => pickWords(n));
      ws.querySelector('.out-host').innerHTML = `<div class="phrase-list">${current.map((w, i) => `
        <div class="phrase"><span class="f-idx">${i + 1}</span>${w.map((x, j) => `<span class="word"><i>${j + 1}</i>${x}</span>`).join('')}</div>`).join('')}</div>`;
    }

    ws.querySelector('#go').onclick = render;
    ws.querySelector('#copyAll').onclick = () => copyText(current.map((w) => w.join(' ')).join('\n'));
    render();
  },
};
