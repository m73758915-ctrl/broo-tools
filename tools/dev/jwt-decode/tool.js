import { el, icon, toast, esc } from '/js/core/ui.js';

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

function b64urlToText(part) {
  let s = part.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

const pad = (n) => String(n).padStart(2, '0');
const when = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

function duration(ms) {
  const abs = Math.abs(ms);
  const d = Math.floor(abs / 86400000);
  const h = Math.floor((abs % 86400000) / 3600000);
  const m = Math.floor((abs % 3600000) / 60000);
  const parts = [];
  if (d) parts.push(`${d} يوم`);
  if (h) parts.push(`${h} ساعة`);
  if (m || (!d && !h)) parts.push(`${m} دقيقة`);
  return parts.join(' و');
}

const CLAIMS = {
  iss: 'جهة الإصدار', sub: 'الموضوع', aud: 'الجهة المستهدفة', exp: 'ينتهي في', nbf: 'يبدأ في',
  iat: 'أُنشئ في', jti: 'معرّف الرمز', scope: 'الصلاحيات', name: 'الاسم', email: 'البريد',
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> ألصق رمز JWT</div>
        <div class="field">
          <textarea id="in" rows="6" spellcheck="false" dir="ltr" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.signature"></textarea>
          <span class="hint">الفك يجري داخل المتصفح. التوقيع لا يُتحقّق منه لأن ذلك يحتاج المفتاح السري.</span>
        </div>
        <div class="actions">
          <button class="btn btn-ghost" id="clear">مسح</button>
          <button class="btn btn-ghost" id="copy-payload">${icon('layers', 17)} نسخ البيانات</button>
        </div>
        <div class="err-host"></div>
        <div class="out-host" style="margin-top:14px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), errHost = $('.err-host'), outHost = $('.out-host');
    let payloadText = '';

    function block(title, body) {
      return el(`
        <div class="field">
          <label>${title}</label>
          <textarea rows="7" readonly spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace">${esc(body)}</textarea>
        </div>`);
    }

    function run() {
      errHost.replaceChildren();
      outHost.replaceChildren();
      payloadText = '';
      const raw = input.value.trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '');
      if (!raw) return;
      const parts = raw.split('.');
      if (parts.length < 2) {
        errHost.replaceChildren(el('<div class="error">هذا ليس رمز JWT: يجب أن يحتوي على نقطتين تفصلان الترويسة والبيانات والتوقيع.</div>'));
        return;
      }
      let header, payload;
      try {
        header = JSON.parse(b64urlToText(parts[0]));
      } catch (_) {
        errHost.replaceChildren(el('<div class="error">تعذّر قراءة ترويسة الرمز — تأكّد من نسخه كاملًا.</div>'));
        return;
      }
      try {
        payload = JSON.parse(b64urlToText(parts[1]));
      } catch (_) {
        errHost.replaceChildren(el('<div class="error">تعذّر قراءة بيانات الرمز — قد تكون مشفّرة (JWE) أو ناقصة.</div>'));
        return;
      }

      const box = el('<div></div>');
      box.appendChild(block('الترويسة', JSON.stringify(header, null, 2)));
      payloadText = JSON.stringify(payload, null, 2);
      box.appendChild(block('البيانات', payloadText));

      const now = Date.now();
      const rows = [];
      if (header.alg) rows.push(['الخوارزمية', String(header.alg)]);
      if (header.typ) rows.push(['النوع', String(header.typ)]);
      Object.keys(CLAIMS).forEach((k) => {
        if (!(k in payload)) return;
        let value = payload[k];
        if ((k === 'exp' || k === 'iat' || k === 'nbf') && typeof value === 'number') {
          const d = new Date(value * 1000);
          let extra = '';
          if (k === 'exp') extra = value * 1000 < now ? ` — منتهٍ منذ ${duration(now - value * 1000)}` : ` — صالح لـ ${duration(value * 1000 - now)}`;
          if (k === 'nbf' && value * 1000 > now) extra = ` — لم يبدأ بعد (${duration(value * 1000 - now)})`;
          value = `${when(d)}${extra}`;
        } else if (typeof value === 'object') value = JSON.stringify(value);
        rows.push([CLAIMS[k] + ` (${k})`, String(value)]);
      });
      Object.keys(payload).forEach((k) => {
        if (CLAIMS[k]) return;
        const v = payload[k];
        rows.push([k, typeof v === 'object' ? JSON.stringify(v) : String(v)]);
      });

      const table = el('<div class="panel" style="padding:6px 0;margin-top:6px"></div>');
      rows.forEach(([name, value]) => {
        const isBad = /منتهٍ|لم يبدأ/.test(value);
        table.appendChild(el(`
          <div class="frow" style="border:0;background:transparent;padding:9px 14px">
            <span class="f-ico">${icon(isBad ? 'x' : 'check', 15)}</span>
            <div class="f-main">
              <div class="f-meta"><span>${esc(name)}</span></div>
              <div class="f-name" style="white-space:normal;word-break:break-word">${esc(value)}</div>
            </div>
          </div>`));
      });
      box.appendChild(table);
      box.appendChild(el(`<div class="notice" style="margin-top:10px">التوقيع (${parts.length > 2 && parts[2] ? 'موجود' : 'غير موجود'}) لم يُتحقّق منه. أي أحد يستطيع قراءة هذه البيانات، فلا تضع فيها كلمات مرور أو أسرارًا.</div>`));
      outHost.appendChild(box);
    }

    input.addEventListener('input', run);
    $('#clear').onclick = () => { input.value = ''; run(); input.focus(); };
    $('#copy-payload').onclick = () => copyText(payloadText);
    run();
  },
};
