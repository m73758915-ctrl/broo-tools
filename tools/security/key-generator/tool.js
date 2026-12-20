import { el, icon, copyText } from '/js/core/ui.js';

const b64url = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الإعدادات</div>
        <div class="row-2">
          <div class="field">
            <label for="len">عدد البايتات</label>
            <input type="number" id="len" value="32" min="8" max="128" inputmode="numeric">
          </div>
          <div class="field">
            <label>الصيغة</label>
            <div class="seg" id="fmt">
              <button data-f="hex" class="is-active">Hex</button>
              <button data-f="b64">Base64</button>
              <button data-f="url">URL-safe</button>
            </div>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('bolt', 18)} توليد مفتاح</button>
          <button class="btn btn-ghost" id="copy">نسخ</button>
        </div>
        <div class="out-host" style="margin-top:16px"></div>
      </section>`));

    let fmt = 'hex', current = '';
    ws.querySelectorAll('#fmt button').forEach((b) => {
      b.onclick = () => { fmt = b.dataset.f; ws.querySelectorAll('#fmt button').forEach((x) => x.classList.toggle('is-active', x === b)); render(); };
    });

    function render() {
      const n = Math.max(8, Math.min(128, Number(ws.querySelector('#len').value) || 32));
      const bytes = crypto.getRandomValues(new Uint8Array(n));
      current = fmt === 'hex'
        ? Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')
        : fmt === 'b64' ? btoa(String.fromCharCode(...bytes)) : b64url(bytes);
      ws.querySelector('.out-host').innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} المفتاح جاهز</div>
          <div class="r-name" dir="ltr" style="font-family:ui-monospace,monospace;word-break:break-all;color:var(--text);font-size:13px">${current}</div>
          <div class="r-stats"><span>البايتات: <b>${n}</b></span><span>الإنتروبيا: <b>${n * 8}</b> بت</span><span>الصيغة: <b>${fmt === 'url' ? 'URL-safe' : fmt.toUpperCase()}</b></span></div>
        </div>`;
    }

    ws.querySelector('#go').onclick = render;
    ws.querySelector('#copy').onclick = () => current && copyText(current);
    ws.querySelector('#len').addEventListener('change', render);
    render();
  },
};
