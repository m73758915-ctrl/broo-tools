import { el, icon, copyText } from '/js/core/ui.js';

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> إعدادات الشبكة</div>
        <div class="row-2">
          <div class="field">
            <label for="cols">الأعمدة</label>
            <input type="number" id="cols" value="3" min="1" max="12" inputmode="numeric">
          </div>
          <div class="field">
            <label for="rows">الصفوف</label>
            <input type="number" id="rows" value="2" min="1" max="12" inputmode="numeric">
          </div>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="gap">المسافة (gap)</label>
            <input type="number" id="gap" value="12" min="0" max="80" inputmode="numeric">
          </div>
          <div class="field">
            <label>عرض العمود</label>
            <div class="seg" id="mode">
              <button data-m="fr" class="is-active">متساوٍ</button>
              <button data-m="px">بكسل</button>
            </div>
          </div>
        </div>
        <div class="preview-box" id="prev" style="padding:12px"></div>
        <div class="field" style="margin-top:16px">
          <label>كود CSS</label>
          <textarea id="css" rows="6" readonly dir="ltr" style="font-family:ui-monospace,monospace;font-size:12.5px"></textarea>
        </div>
        <div class="actions"><button class="btn btn-primary" id="cp">${icon('file', 18)} نسخ الكود</button></div>
      </section>`));

    let mode = 'fr';
    const upd = () => {
      const cols = Math.max(1, Math.min(12, Number(ws.querySelector('#cols').value) || 3));
      const rows = Math.max(1, Math.min(12, Number(ws.querySelector('#rows').value) || 2));
      const gap = Math.max(0, Number(ws.querySelector('#gap').value) || 0);
      const track = mode === 'fr' ? '1fr' : '120px';
      const css = `display: grid;\ngrid-template-columns: repeat(${cols}, ${track});\ngrid-template-rows: repeat(${rows}, 80px);\ngap: ${gap}px;`;
      ws.querySelector('#css').value = css;
      const prev = ws.querySelector('#prev');
      prev.style.display = 'grid';
      prev.style.gridTemplateColumns = `repeat(${cols}, ${track})`;
      prev.style.gridTemplateRows = `repeat(${rows}, 80px)`;
      prev.style.gap = gap + 'px';
      prev.innerHTML = Array.from({ length: cols * rows }, (_, i) => `<div class="grid-cell">${i + 1}</div>`).join('');
    };
    ws.querySelectorAll('input').forEach((i) => i.addEventListener('input', upd));
    ws.querySelectorAll('#mode button').forEach((b) => {
      b.onclick = () => { mode = b.dataset.m; ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === b)); upd(); };
    });
    ws.querySelector('#cp').onclick = () => copyText(ws.querySelector('#css').value);
    upd();
  },
};
