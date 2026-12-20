import { el, icon, toast, fmtInt, normalizeDigits } from '/js/core/ui.js';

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

const pad = (n) => String(n).padStart(2, '0');

function localParts(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function relative(d) {
  const diff = Date.now() - d.getTime();
  const abs = Math.abs(diff);
  const min = 60000, hour = 3600000, day = 86400000;
  const ar = (n, one, two, few, many) => {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
  };
  let text;
  if (abs < min) text = 'أقل من دقيقة';
  else if (abs < hour) { const n = Math.round(abs / min); text = ar(n, 'دقيقة', 'دقيقتان', `${n} دقائق`, `${n} دقيقة`); }
  else if (abs < day) { const n = Math.round(abs / hour); text = ar(n, 'ساعة', 'ساعتان', `${n} ساعات`, `${n} ساعة`); }
  else if (abs < 30 * day) { const n = Math.round(abs / day); text = ar(n, 'يوم', 'يومان', `${n} أيام`, `${n} يومًا`); }
  else if (abs < 365 * day) { const n = Math.round(abs / (30 * day)); text = ar(n, 'شهر', 'شهران', `${n} أشهر`, `${n} شهرًا`); }
  else { const n = Math.round(abs / (365 * day)); text = ar(n, 'سنة', 'سنتان', `${n} سنوات`, `${n} سنة`); }
  return diff >= 0 ? `قبل ${text}` : `بعد ${text}`;
}

function weekdays(d) {
  return d.toLocaleDateString('ar', { weekday: 'long' });
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> طابع وقت ← تاريخ</div>
        <div class="field">
          <label for="in">الطابع (ثوانٍ أو مللي ثانية — يُكتشف تلقائيًا)</label>
          <input type="text" id="in" dir="ltr" placeholder="1766000000" inputmode="numeric">
          <span class="hint">يقبل أرقامًا عربية أيضًا. القيم من 11 رقمًا وأكثر تُعامل كمللي ثانية.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('calc', 18)} تحويل</button>
          <button class="btn btn-ghost" id="now">الوقت الآن</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="out-host" style="margin-top:14px"></div>

        <div class="panel-title" style="margin-top:26px"><span class="step">٢</span> تاريخ ← طابع وقت</div>
        <div class="field">
          <label for="dt">التاريخ والوقت (بتوقيت جهازك)</label>
          <input type="datetime-local" id="dt" dir="ltr" step="1">
        </div>
        <div class="actions">
          <button class="btn btn-ghost" id="to-ts">${icon('rotate', 18)} احسب الطابع</button>
        </div>
        <div class="kv" id="ts-out" style="margin-top:12px"></div>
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
              <div class="f-name" dir="ltr" style="font-family:ui-monospace,monospace;white-space:normal">${value}</div>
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
      if (!/^-?\d+(\.\d+)?$/.test(raw)) {
        outHost.replaceChildren();
        errHost.replaceChildren(el('<div class="error">أدخل رقمًا فقط: طابع وقت بالثواني أو بالمللي ثانية.</div>'));
        return;
      }
      const num = Number(raw);
      const ms = Math.abs(num) >= 1e11 ? num : num * 1000;
      const d = new Date(ms);
      if (!Number.isFinite(d.getTime())) {
        errHost.replaceChildren(el('<div class="error">الرقم خارج النطاق الذي يستطيع المتصفح تمثيله كتاريخ.</div>'));
        return;
      }
      const iso = d.toISOString();
      rows([
        ['التوقيت المحلي', `${localParts(d)} (${weekdays(d)})`],
        ['التوقيت العالمي UTC', iso.replace('T', ' ').replace('Z', '')],
        ['بالثواني', String(Math.floor(ms / 1000))],
        ['بالمللي ثانية', String(ms)],
        ['الوقت النسبي', relative(d)],
        ['صيغة ISO', iso],
      ]);
    }

    $('#go').onclick = convert;
    input.addEventListener('input', convert);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') convert(); });
    $('#now').onclick = () => { input.value = String(Math.floor(Date.now() / 1000)); convert(); };
    $('#clear').onclick = () => { input.value = ''; outHost.replaceChildren(); errHost.replaceChildren(); $('#ts-out').textContent = ''; input.focus(); };
    $('#to-ts').onclick = () => {
      const v = $('#dt').value;
      if (!v) { toast('اختر تاريخًا ووقتًا أولًا.', 'err'); return; }
      const d = new Date(v);
      if (!Number.isFinite(d.getTime())) { toast('التاريخ غير صالح.', 'err'); return; }
      $('#ts-out').innerHTML = `<span>بالثواني: <b dir="ltr">${fmtInt(Math.floor(d.getTime() / 1000))}</b></span><span>بالمللي ثانية: <b dir="ltr">${fmtInt(d.getTime())}</b></span><span>UTC: <b dir="ltr">${d.toISOString()}</b></span>`;
    };
    const now = new Date();
    $('#dt').value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    input.value = String(Math.floor(Date.now() / 1000));
    convert();
  },
};
