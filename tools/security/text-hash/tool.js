import { el, icon, copyText } from '/js/core/ui.js';

const ALGOS = [
  { id: 'SHA-256', label: 'SHA-256' },
  { id: 'SHA-1', label: 'SHA-1' },
  { id: 'SHA-384', label: 'SHA-384' },
  { id: 'SHA-512', label: 'SHA-512' },
];

const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> النص والخوارزمية</div>
        <div class="field">
          <label for="text">النص</label>
          <textarea id="text" rows="5" placeholder="اكتب أو الصق النص هنا…" spellcheck="false"></textarea>
        </div>
        <div class="field">
          <label>الخوارزمية</label>
          <div class="seg" id="algo">${ALGOS.map((a, i) => `<button data-a="${a.id}" class="${i === 0 ? 'is-active' : ''}">${a.label}</button>`).join('')}</div>
        </div>
        <div class="actions"><button class="btn btn-primary" id="go">${icon('bolt', 18)} احسب التجزئة</button></div>
        <div class="out-host" style="margin-top:16px"></div>
      </section>`));

    let algo = 'SHA-256';
    ws.querySelectorAll('#algo button').forEach((b) => {
      b.onclick = () => { algo = b.dataset.a; ws.querySelectorAll('#algo button').forEach((x) => x.classList.toggle('is-active', x === b)); };
    });

    ws.querySelector('#go').onclick = async () => {
      const text = ws.querySelector('#text').value;
      const out = ws.querySelector('.out-host');
      if (!text) { out.innerHTML = '<div class="notice">اكتب نصًا أولًا.</div>'; return; }
      try {
        const buf = await crypto.subtle.digest(algo, new TextEncoder().encode(text));
        const h = hex(buf), b = b64(buf);
        out.innerHTML = `
          <div class="result">
            <div class="r-head">${icon('check', 17)} ${algo}</div>
            <div class="r-name" dir="ltr" style="font-family:ui-monospace,monospace;word-break:break-all;color:var(--text)">${h}</div>
            <div class="r-stats"><span>Base64: <b dir="ltr" style="font-family:ui-monospace,monospace">${b}</b></span><span>الطول: <b>${h.length / 2}</b> بايت</span></div>
            <div class="r-actions">
              <button class="btn btn-primary" id="c1">نسخ Hex</button>
              <button class="btn btn-ghost" id="c2">نسخ Base64</button>
            </div>
          </div>`;
        out.querySelector('#c1').onclick = () => copyText(h);
        out.querySelector('#c2').onclick = () => copyText(b);
      } catch (err) {
        out.innerHTML = `<div class="error">${err.message}</div>`;
      }
    };
  },
};
