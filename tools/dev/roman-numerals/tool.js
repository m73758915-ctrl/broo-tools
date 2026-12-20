import { el, icon, esc, toast } from '/js/core/ui.js';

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

const TABLE = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

function toRoman(n) {
  let out = '';
  let rest = n;
  for (const [v, sym] of TABLE) {
    while (rest >= v) { out += sym; rest -= v; }
  }
  return out;
}

function fromRoman(src) {
  const s = String(src).trim().toUpperCase().replace(/\s+/g, '');
  if (!s) throw new Error('اكتب رقمًا رومانيًا أولًا.');
  if (!/^[IVXLCDM]+$/.test(s)) throw new Error('يحتوي النص رموزًا غير رومانية. الرموز المسموحة: I, V, X, L, C, D, M.');
  const val = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const cur = val[s[i]], next = val[s[i + 1]];
    if (next && cur < next) total -= cur;
    else total += cur;
  }
  if (total < 1 || total > 3999) throw new Error('النتيجة خارج المدى المدعوم (١ — ٣٩٩٩).');
  return { value: total, canonical: toRoman(total) === s };
}

function breakdown(n) {
  const parts = [];
  let rest = n;
  for (const [v, sym] of TABLE) {
    let count = 0;
    while (rest >= v) { rest -= v; count++; }
    if (count) parts.push(`${sym} = ${v}` + (count > 1 ? ` × ${count}` : ''));
  }
  return parts;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الاتجاه</div>
        <div class="seg" id="dir">
          <button data-dir="n2r" class="is-active">رقم ← روماني</button>
          <button data-dir="r2n">روماني ← رقم</button>
        </div>
        <div class="field" style="margin-top:18px">
          <label for="in" id="in-label">الرقم (١ — ٣٩٩٩)</label>
          <input type="text" id="in" dir="ltr" value="1994" spellcheck="false" style="font-family:ui-monospace,monospace;font-size:18px">
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('calc', 18)} تحويل</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="panel-title" style="margin-top:20px"><span class="step">٢</span> النتيجة</div>
        <div id="result" style="margin-top:12px"></div>
        <div id="detail" style="margin-top:14px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), errHost = $('.err-host'), result = $('#result'), detail = $('#detail');
    let dir = 'n2r';

    function setDir(next) {
      dir = next;
      ws.querySelectorAll('#dir button').forEach((b) => b.classList.toggle('is-active', b.dataset.dir === next));
      $('#in-label').textContent = next === 'n2r' ? 'الرقم (١ — ٣٩٩٩)' : 'الرقم الروماني';
      input.value = next === 'n2r' ? '1994' : 'MCMXCIV';
      run();
    }

    function run() {
      errHost.replaceChildren();
      result.replaceChildren();
      detail.replaceChildren();
      const raw = input.value.trim();
      if (!raw) return;
      try {
        if (dir === 'n2r') {
          const n = Number(raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
          if (!Number.isInteger(n) || n < 1 || n > 3999) throw new Error('أدخل عددًا صحيحًا بين ١ و٣٩٩٩.');
          const roman = toRoman(n);
          result.appendChild(el(`
            <div class="result">
              <div class="r-head">${icon('check', 18)} النتيجة</div>
              <div dir="ltr" style="font-size:34px;font-weight:700;letter-spacing:2px;font-family:ui-monospace,monospace">${esc(roman)}</div>
              <div class="r-stats"><span>القيمة: <b>${n}</b></span><span>عدد الرموز: <b>${roman.length}</b></span></div>
              <div class="r-actions"><button class="btn btn-ghost btn-sm" id="copy-res">نسخ</button></div>
            </div>`));
          result.querySelector('#copy-res').onclick = () => copyText(roman);
          const list = el('<div class="kv" style="flex-direction:column;align-items:flex-start"></div>');
          breakdown(n).forEach((p) => list.appendChild(el(`<span dir="ltr" style="font-family:ui-monospace,monospace">${esc(p)}</span>`)));
          detail.appendChild(el('<div class="panel-sub" style="margin-bottom:6px">تفصيل الرموز</div>'));
          detail.appendChild(list);
        } else {
          const r = fromRoman(raw);
          result.appendChild(el(`
            <div class="result">
              <div class="r-head">${icon('check', 18)} النتيجة</div>
              <div style="font-size:34px;font-weight:700">${r.value}</div>
              <div class="r-stats"><span>بالصيغة القياسية: <b dir="ltr">${esc(toRoman(r.value))}</b></span></div>
              <div class="r-actions"><button class="btn btn-ghost btn-sm" id="copy-res">نسخ</button></div>
            </div>`));
          result.querySelector('#copy-res').onclick = () => copyText(String(r.value));
          if (!r.canonical) {
            detail.appendChild(el('<div class="notice">الصيغة ليست قياسية. الشكل المتعارف عليه هو <b dir="ltr">' + esc(toRoman(r.value)) + '</b>.</div>'));
          }
          const list = el('<div class="kv" style="flex-direction:column;align-items:flex-start;margin-top:12px"></div>');
          breakdown(r.value).forEach((p) => list.appendChild(el(`<span dir="ltr" style="font-family:ui-monospace,monospace">${esc(p)}</span>`)));
          detail.appendChild(list);
        }
      } catch (err) {
        errHost.replaceChildren(el(`<div class="error">${esc(err.message)}</div>`));
      }
    }

    ws.querySelectorAll('#dir button').forEach((b) => { b.onclick = () => setDir(b.dataset.dir); });
    $('#go').onclick = run;
    $('#clear').onclick = () => { input.value = ''; errHost.replaceChildren(); result.replaceChildren(); detail.replaceChildren(); input.focus(); };
    input.addEventListener('input', run);
    run();
  },
};
