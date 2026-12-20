import { el, icon, copyText } from '/js/core/ui.js';

function pin(len, avoidRepeat) {
  let out = '';
  let last = -1;
  while (out.length < len) {
    const r = crypto.getRandomValues(new Uint32Array(1))[0] % 10;
    if (avoidRepeat && r === last) continue;
    out += String(r);
    last = r;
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
            <label>الطول</label>
            <div class="seg" id="len">
              <button data-n="4">٤</button>
              <button data-n="6" class="is-active">٦</button>
              <button data-n="8">٨</button>
              <button data-n="12">١٢</button>
            </div>
          </div>
          <div class="field">
            <label for="count">العدد</label>
            <input type="number" id="count" value="5" min="1" max="20" inputmode="numeric">
          </div>
        </div>
        <div class="field">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="noRep" style="width:18px;height:18px;accent-color:#35e6c4">
            بدون تكرار رقم متتالٍ
          </label>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('bolt', 18)} توليد</button>
          <button class="btn btn-ghost" id="copyAll">نسخ الكل</button>
        </div>
        <div class="out-host" style="margin-top:16px"></div>
      </section>`));

    let len = 6, current = [];
    ws.querySelectorAll('#len button').forEach((b) => {
      b.onclick = () => { len = Number(b.dataset.n); ws.querySelectorAll('#len button').forEach((x) => x.classList.toggle('is-active', x === b)); };
    });

    function render() {
      const count = Math.max(1, Math.min(20, Number(ws.querySelector('#count').value) || 5));
      const noRep = ws.querySelector('#noRep').checked;
      current = Array.from({ length: count }, () => pin(len, noRep));
      const host = ws.querySelector('.out-host');
      host.innerHTML = `<div class="file-list">${current.map((p, i) => `
        <div class="frow">
          <span class="f-idx">${i + 1}</span>
          <div class="f-main"><div class="f-name" dir="ltr" style="font-family:ui-monospace,monospace;letter-spacing:3px">${p}</div></div>
          <div class="f-actions"><button class="btn-icon" data-copy="${i}" title="نسخ">${icon('file', 15)}</button></div>
        </div>`).join('')}</div>`;
      host.querySelectorAll('[data-copy]').forEach((b) => { b.onclick = () => copyText(current[Number(b.dataset.copy)]); });
    }

    ws.querySelector('#go').onclick = render;
    ws.querySelector('#copyAll').onclick = () => copyText(current.join('\n'));
    render();
  },
};
