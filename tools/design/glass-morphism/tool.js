import { el, icon, copyText } from '/js/core/ui.js';

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> إعدادات الزجاج</div>
        <div class="field">
          <label for="blur">الضبابية: <b id="v-blur">18</b>px</label>
          <input type="range" id="blur" min="0" max="40" value="18" style="accent-color:#35e6c4">
        </div>
        <div class="field">
          <label for="op">شفافية الخلفية: <b id="v-op">18</b>%</label>
          <input type="range" id="op" min="0" max="60" value="18" style="accent-color:#35e6c4">
        </div>
        <div class="field">
          <label for="rad">الاستدارة: <b id="v-rad">20</b>px</label>
          <input type="range" id="rad" min="0" max="48" value="20" style="accent-color:#35e6c4">
        </div>
        <div class="field">
          <label for="border">سماكة الحد: <b id="v-border">1</b>px</label>
          <input type="range" id="border" min="0" max="4" value="1" style="accent-color:#35e6c4">
        </div>
        <div class="preview-box" id="prev" style="background:linear-gradient(120deg,#35e6c4,#7c5cff 60%,#e9c98b);padding:26px;display:grid;place-items:center">
          <div id="card" style="padding:22px 26px;color:#fff;font-weight:600">بطاقة زجاجية</div>
        </div>
        <div class="field" style="margin-top:16px">
          <label>كود CSS</label>
          <textarea id="css" rows="6" readonly dir="ltr" style="font-family:ui-monospace,monospace;font-size:12.5px"></textarea>
        </div>
        <div class="actions"><button class="btn btn-primary" id="cp">${icon('file', 18)} نسخ الكود</button></div>
      </section>`));

    const upd = () => {
      const blur = Number(ws.querySelector('#blur').value);
      const op = Number(ws.querySelector('#op').value) / 100;
      const rad = Number(ws.querySelector('#rad').value);
      const border = Number(ws.querySelector('#border').value);
      ws.querySelector('#v-blur').textContent = String(blur);
      ws.querySelector('#v-op').textContent = String(Math.round(op * 100));
      ws.querySelector('#v-rad').textContent = String(rad);
      ws.querySelector('#v-border').textContent = String(border);
      const css = `background: rgba(255, 255, 255, ${op});\nbackdrop-filter: blur(${blur}px);\n-webkit-backdrop-filter: blur(${blur}px);\nborder: ${border}px solid rgba(255, 255, 255, 0.18);\nborder-radius: ${rad}px;`;
      ws.querySelector('#css').value = css;
      const card = ws.querySelector('#card');
      card.style.background = `rgba(255, 255, 255, ${op})`;
      card.style.backdropFilter = `blur(${blur}px)`;
      card.style.webkitBackdropFilter = `blur(${blur}px)`;
      card.style.border = `${border}px solid rgba(255, 255, 255, 0.18)`;
      card.style.borderRadius = rad + 'px';
    };
    ws.querySelectorAll('input').forEach((i) => i.addEventListener('input', upd));
    ws.querySelector('#cp').onclick = () => copyText(ws.querySelector('#css').value);
    upd();
  },
};
