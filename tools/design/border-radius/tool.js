import { el, icon, copyText } from '/js/core/ui.js';

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الزوايا</div>
        <div class="field">
          <label for="all">كل الزوايا: <b id="v-all">16px</b></label>
          <input type="range" id="all" min="0" max="120" value="16" style="accent-color:#35e6c4">
        </div>
        <div class="field">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="indep" style="width:18px;height:18px;accent-color:#35e6c4">
            ضبط كل زاوية على حدة
          </label>
        </div>
        <div id="indepBox" hidden>
          ${[['tl', 'أعلى يمين'], ['tr', 'أعلى يسار'], ['br', 'أسفل يسار'], ['bl', 'أسفل يمين']].map(([k, label]) => `
            <div class="field">
              <label for="c-${k}">${label}: <b id="v-${k}">16px</b></label>
              <input type="range" id="c-${k}" min="0" max="120" value="16" style="accent-color:#35e6c4">
            </div>`).join('')}
        </div>
        <div class="preview-box" id="prev" style="display:grid;place-items:center"><span class="dim">معاينة</span></div>
        <div class="field" style="margin-top:16px">
          <label>كود CSS</label>
          <textarea id="css" rows="2" readonly dir="ltr" style="font-family:ui-monospace,monospace;font-size:12.5px"></textarea>
        </div>
        <div class="actions"><button class="btn btn-primary" id="cp">${icon('file', 18)} نسخ الكود</button></div>
      </section>`));

    const upd = () => {
      const all = Number(ws.querySelector('#all').value);
      const indep = ws.querySelector('#indep').checked;
      ws.querySelector('#v-all').textContent = all + 'px';
      const c = {};
      ['tl', 'tr', 'br', 'bl'].forEach((k) => {
        const v = indep ? Number(ws.querySelector('#c-' + k).value) : all;
        c[k] = v;
        ws.querySelector('#v-' + k).textContent = v + 'px';
      });
      const css = indep ? `${c.tl}px ${c.tr}px ${c.br}px ${c.bl}px` : all + 'px';
      ws.querySelector('#prev').style.borderRadius = css;
      ws.querySelector('#css').value = 'border-radius: ' + css + ';';
    };
    ws.querySelectorAll('input').forEach((i) => i.addEventListener('input', upd));
    ws.querySelector('#indep').addEventListener('change', (e) => {
      ws.querySelector('#indepBox').hidden = !e.target.checked;
      if (e.target.checked) {
        const all = ws.querySelector('#all').value;
        ['tl', 'tr', 'br', 'bl'].forEach((k) => { ws.querySelector('#c-' + k).value = all; });
      }
      upd();
    });
    ws.querySelector('#cp').onclick = () => copyText(ws.querySelector('#css').value);
    upd();
  },
};
