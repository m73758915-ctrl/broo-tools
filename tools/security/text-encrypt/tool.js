import { el, icon, copyText, toast } from '/js/core/ui.js';

const PREFIX = 'أدوات-برو:1:';
const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFrom(pass, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function encrypt(text, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(pass, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
  const pack = new Uint8Array(salt.length + iv.length + ct.length);
  pack.set(salt, 0); pack.set(iv, 16); pack.set(ct, 28);
  return PREFIX + b64(pack);
}

async function decrypt(payload, pass) {
  if (!payload.startsWith(PREFIX)) throw new Error('هذه ليست رسالة مشفّرة بأدوات برو.');
  const raw = unb64(payload.slice(PREFIX.length).trim());
  if (raw.length < 29) throw new Error('الرسالة ناقصة أو تالفة.');
  const salt = raw.slice(0, 16), iv = raw.slice(16, 28), ct = raw.slice(28);
  const key = await keyFrom(pass, salt);
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    return dec.decode(pt);
  } catch (_) {
    throw new Error('كلمة السر غير صحيحة أو الرسالة عُدّلت.');
  }
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الوضع</div>
        <div class="seg" id="mode">
          <button data-m="enc" class="is-active">تشفير</button>
          <button data-m="dec">فكّ التشفير</button>
        </div>
        <div class="field" style="margin-top:16px">
          <label for="text">النص</label>
          <textarea id="text" rows="5" placeholder="اكتب النص هنا…" spellcheck="false"></textarea>
        </div>
        <div class="field">
          <label for="pass">كلمة السر</label>
          <input type="text" id="pass" placeholder="كلمة سر قوية" autocomplete="off" spellcheck="false">
          <span class="hint">AES-GCM بمفتاح مشتق من كلمة السر (PBKDF2، ١٥٠ ألف دورة). لا تُحفظ كلمة السر ولا تُرسل.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('lock', 18)} تشفير</button>
        </div>
        <div class="out-host" style="margin-top:16px"></div>
      </section>`));

    let mode = 'enc';
    ws.querySelectorAll('#mode button').forEach((b) => {
      b.onclick = () => {
        mode = b.dataset.m;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === b));
        ws.querySelector('#go').innerHTML = mode === 'enc' ? icon('lock', 18) + ' تشفير' : icon('search', 18) + ' فكّ التشفير';
        ws.querySelector('#text').placeholder = mode === 'enc' ? 'اكتب النص هنا…' : 'الصق الرسالة المشفّرة هنا…';
        ws.querySelector('.out-host').innerHTML = '';
      };
    });

    ws.querySelector('#go').onclick = async () => {
      const text = ws.querySelector('#text').value;
      const pass = ws.querySelector('#pass').value;
      const out = ws.querySelector('.out-host');
      if (!text.trim() || !pass) { out.innerHTML = '<div class="notice">اكتب النص وكلمة السر.</div>'; return; }
      try {
        if (mode === 'enc') {
          const payload = await encrypt(text, pass);
          out.innerHTML = `
            <div class="result">
              <div class="r-head">${icon('check', 17)} تم التشفير</div>
              <div class="r-name">الصق هذه الرسالة كاملة — تحتوي المفتاح الملوّح والـ IV.</div>
              <textarea id="res" rows="5" readonly dir="ltr" style="font-family:ui-monospace,monospace;font-size:12px">${payload}</textarea>
              <div class="r-actions"><button class="btn btn-primary" id="cp">نسخ الرسالة</button></div>
            </div>`;
          out.querySelector('#cp').onclick = () => copyText(payload);
        } else {
          const plain = await decrypt(text.trim(), pass);
          out.innerHTML = `
            <div class="result">
              <div class="r-head">${icon('check', 17)} تم فكّ التشفير</div>
              <textarea id="res" rows="5" readonly>${plain.replace(/</g, '&lt;')}</textarea>
              <div class="r-actions"><button class="btn btn-primary" id="cp">نسخ النص</button></div>
            </div>`;
          out.querySelector('#cp').onclick = () => copyText(plain);
        }
      } catch (err) {
        out.innerHTML = `<div class="error">${err.message || 'تعذّر تنفيذ العملية.'}</div>`;
      }
    };
  },
};
