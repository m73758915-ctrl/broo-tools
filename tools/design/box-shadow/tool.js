import { el, icon, copyText } from '/js/core/ui.js';

export default {
  mount(ws) {
    const rows = [
      ['x', 'إزاحة أفقية', -50, 50, 0],
      ['y', 'إزاحة رأسية', -50, 50, 12],
      ['blur', 'التمويه', 0, 100, 30],
      ['spread', 'الانتشار', -30, 40, -8],
      ['alpha', 'الشفافية', 0, 100, 35],
    ];
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> إعدادات الظل</div>
        ${rows.map(([k, label, min, max, val]) => `
          <div class="field">
            <label for="s-${k}">${label}: <b id="v-${k}">${val}${k === 'alpha' ? '%' : 'px'}</b></label>
            <input type="range" id="s-${k}" min="${min}" max="${max}" value="${val}" style="accent-color:#35e6c4">
          </div>`).join('')}
        <div class="field">
          <label for="color">اللون</label>
          <input type="color" id="color" value="#000000" style="height:44px;padding:4px;cursor:pointer">
        </div>
        <div class="field">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="inset" style="width:18px;height:18px;accent-color:#35e6c4">
            ظل داخلي (inset)
          </label>
        </div>
        <div class="preview-box" id="prev" style="display:grid;place-items:center"><span class="dim">معاينة</span></div>
        <div class="field" style="margin-top:16px">
          <label>كود CSS</label>
          <textarea id="css" rows="2" readonly dir="ltr" style="font-family:ui-monospace,monospace;font-size:12.5px"></textarea>
        </div>
        <div class="actions"><button class="btn btn-primary" id="cp">${icon('file', 18)} نسخ الكود</button></div>
      </section>`));

    const val = (k) => Number(ws.querySelector('#s-' + k).value);
    const upd = () => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(ws.querySelector('#color').value.slice(i, i + 2), 16));
      const a = val('alpha') / 100;
      const inset = ws.querySelector('#inset').checked ? 'inset ' : '';
      const css = `${inset}${val('x')}px ${val('y')}px ${val('blur')}px ${val('spread')}px rgba(${r}, ${g}, ${b}, ${a})`;
      rows.forEach(([k]) => { ws.querySelector('#v-' + k).textContent = val(k) + (k === 'alpha' ? '%' : 'px'); });
      ws.querySelector('#prev').style.boxShadow = css;
      ws.querySelector('#css').value = 'box-shadow: ' + css + ';';
    };
    ws.querySelectorAll('input').forEach((i) => i.addEventListener('input', upd));
    ws.querySelector('#cp').onclick = () => copyText(ws.querySelector('#css').value);
    upd();
  },
};
