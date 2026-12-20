import { el, icon } from '/js/core/ui.js';
import { downloadBlob } from '/js/core/ui.js';

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الأيقونة</div>
        <div class="row-2">
          <div class="field">
            <label for="ch">الحرف أو الرمز</label>
            <input type="text" id="ch" value="ب" maxlength="2">
          </div>
          <div class="field">
            <label>الشكل</label>
            <div class="seg" id="shape">
              <button data-s="circle" class="is-active">دائرة</button>
              <button data-s="square">مربع</button>
            </div>
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="bg">الخلفية</label>
            <input type="color" id="bg" value="#35e6c4" style="height:44px;padding:4px;cursor:pointer">
          </div>
          <div class="field">
            <label for="fg">لون الحرف</label>
            <input type="color" id="fg" value="#062420" style="height:44px;padding:4px;cursor:pointer">
          </div>
        </div>
        <div class="field">
          <label for="size">الحجم: <b id="sVal">256</b> بكسل</label>
          <input type="range" id="size" min="64" max="512" step="16" value="256" style="accent-color:#35e6c4">
        </div>
        <div class="preview-box" id="prev" style="display:grid;place-items:center;background:transparent;border:0"></div>
        <div class="actions">
          <button class="btn btn-primary" id="dl">${icon('download', 18)} تنزيل PNG</button>
        </div>
      </section>`));

    let shape = 'circle';
    const canvas = document.createElement('canvas');

    const draw = () => {
      const ch = ws.querySelector('#ch').value || 'ب';
      const bg = ws.querySelector('#bg').value;
      const fg = ws.querySelector('#fg').value;
      const size = Number(ws.querySelector('#size').value);
      ws.querySelector('#sVal').textContent = String(size);
      canvas.width = canvas.height = size;
      const c = canvas.getContext('2d');
      c.clearRect(0, 0, size, size);
      c.fillStyle = bg;
      if (shape === 'circle') {
        c.beginPath();
        c.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        c.fill();
      } else {
        const r = size * 0.18;
        c.beginPath();
        c.roundRect ? c.roundRect(0, 0, size, size, r) : c.rect(0, 0, size, size);
        c.fill();
      }
      c.fillStyle = fg;
      c.font = `700 ${size * 0.5}px 'IBM Plex Sans Arabic', system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ch, size / 2, size * 0.54);
      const prev = ws.querySelector('#prev');
      prev.innerHTML = '';
      const img = new Image();
      img.src = canvas.toDataURL('image/png');
      img.style.width = '140px';
      img.style.height = '140px';
      img.style.borderRadius = shape === 'circle' ? '50%' : '14px';
      prev.appendChild(img);
    };

    ws.querySelectorAll('input').forEach((i) => i.addEventListener('input', draw));
    ws.querySelectorAll('#shape button').forEach((b) => {
      b.onclick = () => { shape = b.dataset.s; ws.querySelectorAll('#shape button').forEach((x) => x.classList.toggle('is-active', x === b)); draw(); };
    });
    ws.querySelector('#dl').onclick = () => {
      canvas.toBlob((blob) => downloadBlob(blob, 'أيقونة.png'), 'image/png');
    };
    draw();
  },
};
