import { el, icon, copyText } from '/js/core/ui.js';

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> القيمة</div>
        <div class="row-2">
          <div class="field">
            <label for="val">القيمة</label>
            <input type="number" id="val" value="16" step="0.1" inputmode="decimal">
          </div>
          <div class="field">
            <label>الوحدة</label>
            <div class="seg" id="unit">
              <button data-u="px" class="is-active">px</button>
              <button data-u="rem">rem</button>
              <button data-u="em">em</button>
              <button data-u="pt">pt</button>
              <button data-u="%">%</button>
            </div>
          </div>
        </div>
        <div class="field">
          <label for="root">حجم الخط الأساسي (html): <b id="rootVal">16</b>px</label>
          <input type="range" id="root" min="10" max="24" value="16" style="accent-color:#35e6c4">
        </div>
        <div class="out-host"></div>
      </section>`));

    let unit = 'px';
    const host = ws.querySelector('.out-host');

    const upd = () => {
      const v = Number(ws.querySelector('#val').value) || 0;
      const root = Number(ws.querySelector('#root').value);
      ws.querySelector('#rootVal').textContent = String(root);
      let px = v;
      if (unit === 'rem') px = v * root;
      else if (unit === 'em') px = v * root;
      else if (unit === 'pt') px = v * (96 / 72);
      else if (unit === '%') px = (v / 100) * root;
      const rows = [
        ['px', px.toFixed(2)],
        ['rem', (px / root).toFixed(3)],
        ['em', (px / root).toFixed(3)],
        ['pt', (px * 72 / 96).toFixed(2)],
        ['%', ((px / root) * 100).toFixed(1)],
      ];
      host.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} النتيجة</div>
          <div class="info-table">
            ${rows.map(([u, n]) => `<div class="info-row"><span>${u}</span><b dir="ltr">${n}${u === '%' ? '%' : u}</b></div>`).join('')}
          </div>
          <div class="r-stats"><span>محسوب على حجم خط أساسي <b>${root}px</b></span></div>
        </div>`;
    };

    ws.querySelectorAll('#unit button').forEach((b) => {
      b.onclick = () => { unit = b.dataset.u; ws.querySelectorAll('#unit button').forEach((x) => x.classList.toggle('is-active', x === b)); upd(); };
    });
    ws.querySelectorAll('input').forEach((i) => i.addEventListener('input', upd));
    upd();
  },
};
