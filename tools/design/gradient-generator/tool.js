import { el, icon, copyText } from '/js/core/ui.js';

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الألوان والاتجاه</div>
        <div class="row-2">
          <div class="field">
            <label for="c1">اللون الأول</label>
            <input type="color" id="c1" value="#35e6c4" style="height:46px;padding:4px;cursor:pointer">
          </div>
          <div class="field">
            <label for="c2">اللون الثاني</label>
            <input type="color" id="c2" value="#e9c98b" style="height:46px;padding:4px;cursor:pointer">
          </div>
        </div>
        <div class="field">
          <label for="angle">الاتجاه: <b id="aVal">120°</b></label>
          <input type="range" id="angle" min="0" max="360" value="120" style="accent-color:#35e6c4">
        </div>
        <div class="field">
          <label>النوع</label>
          <div class="seg" id="type">
            <button data-t="linear" class="is-active">خطّي</button>
            <button data-t="radial">دائري</button>
          </div>
        </div>
        <div class="preview-box" id="prev"></div>
        <div class="field" style="margin-top:16px">
          <label>كود CSS</label>
          <textarea id="css" rows="2" readonly dir="ltr" style="font-family:ui-monospace,monospace;font-size:12.5px"></textarea>
        </div>
        <div class="actions"><button class="btn btn-primary" id="cp">${icon('file', 18)} نسخ الكود</button></div>
      </section>`));

    let type = 'linear';
    const upd = () => {
      const c1 = ws.querySelector('#c1').value;
      const c2 = ws.querySelector('#c2').value;
      const a = Number(ws.querySelector('#angle').value);
      ws.querySelector('#aVal').textContent = a + '°';
      const css = type === 'linear'
        ? `linear-gradient(${a}deg, ${c1}, ${c2})`
        : `radial-gradient(circle at 50% 50%, ${c1}, ${c2})`;
      ws.querySelector('#prev').style.background = css;
      ws.querySelector('#css').value = 'background: ' + css + ';';
    };
    ws.querySelectorAll('input').forEach((i) => i.addEventListener('input', upd));
    ws.querySelectorAll('#type button').forEach((b) => {
      b.onclick = () => { type = b.dataset.t; ws.querySelectorAll('#type button').forEach((x) => x.classList.toggle('is-active', x === b)); upd(); };
    });
    ws.querySelector('#cp').onclick = () => copyText(ws.querySelector('#css').value);
    upd();
  },
};
