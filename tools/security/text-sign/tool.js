import { el, icon, copyText } from '/js/core/ui.js';

const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> النص والمفتاح</div>
        <div class="seg" id="mode">
          <button data-m="sign" class="is-active">توقيع</button>
          <button data-m="verify">تحقّق من توقيع</button>
        </div>
        <div class="field" style="margin-top:16px">
          <label for="text">النص</label>
          <textarea id="text" rows="5" placeholder="النص المطلوب توقيعه…" spellcheck="false"></textarea>
        </div>
        <div class="field">
          <label for="secret">المفتاح السري</label>
          <input type="text" id="secret" placeholder="مفتاح سري مشترك" autocomplete="off" spellcheck="false">
        </div>
        <div class="field" id="sigField" hidden>
          <label for="sig">التوقيع المطلوب التحقّق منه</label>
          <input type="text" id="sig" dir="ltr" placeholder="الصق التوقيع (Base64)…" spellcheck="false" style="font-family:ui-monospace,monospace">
        </div>
        <div class="actions"><button class="btn btn-primary" id="go">${icon('check', 18)} وقّع النص</button></div>
        <div class="out-host" style="margin-top:16px"></div>
      </section>`));

    let mode = 'sign';
    ws.querySelectorAll('#mode button').forEach((b) => {
      b.onclick = () => {
        mode = b.dataset.m;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === b));
        ws.querySelector('#sigField').hidden = mode !== 'verify';
        ws.querySelector('#go').innerHTML = mode === 'sign' ? icon('check', 18) + ' وقّع النص' : icon('search', 18) + ' تحقّق';
        ws.querySelector('.out-host').innerHTML = '';
      };
    });

    ws.querySelector('#go').onclick = async () => {
      const text = ws.querySelector('#text').value;
      const secret = ws.querySelector('#secret').value;
      const out = ws.querySelector('.out-host');
      if (!text || !secret) { out.innerHTML = '<div class="notice">اكتب النص والمفتاح السري.</div>'; return; }
      const sig = await hmac(secret, text);
      if (mode === 'sign') {
        out.innerHTML = `
          <div class="result">
            <div class="r-head">${icon('check', 17)} التوقيع (HMAC-SHA256)</div>
            <div class="r-name" dir="ltr" style="font-family:ui-monospace,monospace;color:var(--text);word-break:break-all">${sig}</div>
            <div class="r-actions"><button class="btn btn-primary" id="cp">نسخ التوقيع</button></div>
          </div>`;
        out.querySelector('#cp').onclick = () => copyText(sig);
      } else {
        const given = ws.querySelector('#sig').value.trim();
        const same = given === sig;
        out.innerHTML = `
          <div class="result" style="border-color:${same ? 'rgba(53,230,196,.35)' : 'rgba(255,122,122,.35)'}">
            <div class="r-head" style="color:${same ? '#a9f4e4' : '#ffc6c6'}">${icon(same ? 'check' : 'x', 17)} ${same ? 'التوقيع صحيح' : 'التوقيع غير مطابق'}</div>
            <div class="r-stats"><span>التوقيع المتوقع: <b dir="ltr" style="font-family:ui-monospace,monospace;font-size:11px">${sig}</b></span></div>
            <div class="notice" style="margin:0">${same ? 'النص لم يتغيّر والمفتاح صحيح.' : 'إما أن النص تغيّر أو أن المفتاح مختلف.'}</div>
          </div>`;
      }
    };
  },
};
