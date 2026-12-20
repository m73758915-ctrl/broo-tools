import { el, icon } from '/js/core/ui.js';

const norm = (s) => s.trim().toLowerCase().replace(/^0x/, '').replace(/\s+/g, '');

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> التجزئتان</div>
        <div class="field">
          <label for="a">التجزئة الأولى</label>
          <input type="text" id="a" dir="ltr" placeholder="مثال: 5f4dcc3b5aa765d61d8327deb882cf99" spellcheck="false" style="font-family:ui-monospace,monospace">
        </div>
        <div class="field">
          <label for="b">التجزئة الثانية</label>
          <input type="text" id="b" dir="ltr" placeholder="الصق التجزئة الثانية…" spellcheck="false" style="font-family:ui-monospace,monospace">
        </div>
        <div class="actions"><button class="btn btn-primary" id="go">${icon('search', 18)} قارن</button></div>
        <div class="out-host" style="margin-top:16px"></div>
      </section>`));

    ws.querySelector('#go').onclick = () => {
      const a = norm(ws.querySelector('#a').value);
      const b = norm(ws.querySelector('#b').value);
      const out = ws.querySelector('.out-host');
      if (!a || !b) { out.innerHTML = '<div class="notice">الصق التجزئتين أولًا.</div>'; return; }
      const same = a === b;
      let firstDiff = -1;
      if (!same) {
        const len = Math.min(a.length, b.length);
        for (let i = 0; i < len; i++) if (a[i] !== b[i]) { firstDiff = i; break; }
        if (firstDiff === -1) firstDiff = len;
      }
      out.innerHTML = `
        <div class="result" style="border-color:${same ? 'rgba(53,230,196,.35)' : 'rgba(255,122,122,.35)'};background:${same ? 'rgba(53,230,196,.06)' : 'rgba(255,122,122,.06)'}">
          <div class="r-head" style="color:${same ? '#a9f4e4' : '#ffc6c6'}">${icon(same ? 'check' : 'x', 17)} ${same ? 'متطابقتان' : 'مختلفتان'}</div>
          <div class="r-stats">
            <span>طول الأولى: <b>${a.length}</b></span>
            <span>طول الثانية: <b>${b.length}</b></span>
            ${same ? '' : `<span>أول اختلاف عند الحرف: <b>${firstDiff + 1}</b></span>`}
          </div>
          <div class="notice" style="margin:0">${same ? 'التجزئتان لنفس النص (مع تجاهل حالة الأحرف والمسافات).' : 'التجزئتان لا تتطابقان، إذًا النصان مختلفان — ولو بفارق حرف واحد.'}</div>
        </div>`;
    };
  },
};
