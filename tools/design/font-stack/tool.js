import { el, icon, copyText } from '/js/core/ui.js';

const ARABIC = ['IBM Plex Sans Arabic', 'Cairo', 'Tajawal', 'Almarai', 'Noto Kufi Arabic', 'Amiri', 'Rubik', 'Alexandria'];
const LATIN = ['system-ui', 'Inter', 'Roboto', 'Open Sans', 'Space Grotesk', 'Poppins', 'Montserrat', 'Georgia'];

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختيار الخطوط</div>
        <div class="row-2">
          <div class="field">
            <label for="ar">الخط العربي الأول</label>
            <select id="ar">${ARABIC.map((f) => `<option>${f}</option>`).join('')}</select>
          </div>
          <div class="field">
            <label for="la">الخط اللاتيني</label>
            <select id="la">${LATIN.map((f) => `<option>${f}</option>`).join('')}</select>
          </div>
        </div>
        <div class="field">
          <label for="fallback">الخط الاحتياطي</label>
          <select id="fallback">
            <option value="sans-serif">sans-serif</option>
            <option value="serif">serif</option>
            <option value="monospace">monospace</option>
          </select>
        </div>
        <div class="field">
          <label for="weight">الوزن</label>
          <select id="weight">
            <option value="400">400 عادي</option>
            <option value="500">500 متوسط</option>
            <option value="600" selected>600 نصف عريض</option>
            <option value="700">700 عريض</option>
          </select>
        </div>
        <div class="preview-box" id="prev" style="padding:20px;background:rgba(255,255,255,.04)">
          <div style="font-size:20px;line-height:1.7">أدوات برو — كل شيء داخل المتصفح</div>
          <div style="font-size:14px;margin-top:8px;color:var(--muted)">The quick brown fox jumps over the lazy dog 1234567890</div>
        </div>
        <div class="field" style="margin-top:16px">
          <label>كود CSS</label>
          <textarea id="css" rows="2" readonly dir="ltr" style="font-family:ui-monospace,monospace;font-size:12.5px"></textarea>
        </div>
        <div class="actions"><button class="btn btn-primary" id="cp">${icon('file', 18)} نسخ الكود</button></div>
      </section>`));

    const upd = () => {
      const ar = ws.querySelector('#ar').value;
      const la = ws.querySelector('#la').value;
      const fb = ws.querySelector('#fallback').value;
      const w = ws.querySelector('#weight').value;
      const stack = `'${ar}', '${la}', ${fb}`;
      const css = `font-family: ${stack};\nfont-weight: ${w};`;
      ws.querySelector('#css').value = css;
      const prev = ws.querySelector('#prev');
      prev.style.fontFamily = stack;
      prev.style.fontWeight = w;
    };
    ws.querySelectorAll('select').forEach((s) => s.addEventListener('change', upd));
    ws.querySelector('#cp').onclick = () => copyText(ws.querySelector('#css').value);
    upd();
  },
};
