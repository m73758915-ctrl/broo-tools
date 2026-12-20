import { el, icon, toast, fmtInt } from '/js/core/ui.js';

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

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الاتجاه</div>
        <div class="seg" id="mode">
          <button data-mode="enc" class="is-active">ترميز</button>
          <button data-mode="dec">فك الترميز</button>
        </div>
        <div class="seg" id="scope" style="margin-top:10px">
          <button data-scope="component" class="is-active">قيمة داخل رابط</button>
          <button data-scope="full">رابط كامل</button>
          <button data-scope="form">نموذج (+ للمسافة)</button>
        </div>
        <div class="field" style="margin-top:18px">
          <label for="in">النص</label>
          <textarea id="in" rows="7" spellcheck="false" dir="ltr" placeholder="مرحبا بك في أدوات برو"></textarea>
        </div>
        <div class="err-host"></div>
        <div class="field">
          <label for="out">النتيجة</label>
          <textarea id="out" rows="7" readonly spellcheck="false" dir="ltr" placeholder="ستظهر النتيجة هنا…"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="swap">${icon('rotate', 17)} عكس الاتجاه</button>
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');
    let mode = 'enc', scope = 'component';

    function run() {
      errHost.replaceChildren();
      const raw = input.value;
      if (!raw) { out.value = ''; stats.textContent = ''; return; }
      try {
        if (mode === 'enc') {
          let res;
          if (scope === 'full') res = encodeURI(raw);
          else if (scope === 'form') res = encodeURIComponent(raw).replace(/%20/g, '+').replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
          else res = encodeURIComponent(raw);
          out.value = res;
        } else {
          const src = scope === 'form' ? raw.replace(/\+/g, ' ') : raw;
          out.value = scope === 'full' ? decodeURI(src) : decodeURIComponent(src);
        }
        stats.innerHTML = `<span>طول المُدخل: <b>${fmtInt(raw.length)}</b></span><span>طول الناتج: <b>${fmtInt(out.value.length)}</b></span>`;
      } catch (err) {
        out.value = ''; stats.textContent = '';
        errHost.replaceChildren(el('<div class="error">النص يحتوي على ترميز غير صالح (مثل % غير مكتمل). تحقّق من الرموز ثم أعد المحاولة.</div>'));
      }
    }

    function sync() {
      ws.querySelectorAll('#mode button').forEach((b) => b.classList.toggle('is-active', b.dataset.mode === mode));
      ws.querySelectorAll('#scope button').forEach((b) => b.classList.toggle('is-active', b.dataset.scope === scope));
    }

    ws.querySelectorAll('#mode button').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; sync(); run(); }; });
    ws.querySelectorAll('#scope button').forEach((b) => { b.onclick = () => { scope = b.dataset.scope; sync(); run(); }; });
    input.addEventListener('input', run);
    $('#swap').onclick = () => {
      const previous = out.value;
      mode = mode === 'enc' ? 'dec' : 'enc';
      sync();
      input.value = previous;
      run();
    };
    $('#copy').onclick = () => copyText(out.value);
    $('#clear').onclick = () => { input.value = ''; run(); input.focus(); };
    out.addEventListener('dblclick', () => copyText(out.value));
  },
};
