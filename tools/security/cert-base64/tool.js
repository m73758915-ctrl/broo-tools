import { el, icon, copyText } from '/js/core/ui.js';

const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join(':').toUpperCase();
const stripPem = (s) => s.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
const wrap = (b64) => b64.replace(/(.{64})/g, '$1\n').trim();

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الشهادة</div>
        <div class="field">
          <label for="in">الصق الشهادة (PEM أو Base64 خام)</label>
          <textarea id="in" rows="8" dir="ltr" placeholder="-----BEGIN CERTIFICATE-----&#10;MIID...&#10;-----END CERTIFICATE-----" spellcheck="false" style="font-family:ui-monospace,monospace;font-size:12px"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('shield', 18)} تحليل الشهادة</button>
        </div>
        <div class="out-host" style="margin-top:16px"></div>
      </section>`));

    ws.querySelector('#go').onclick = async () => {
      const raw = ws.querySelector('#in').value;
      const out = ws.querySelector('.out-host');
      const body = stripPem(raw);
      if (!body) { out.innerHTML = '<div class="notice">الصق شهادة أولًا.</div>'; return; }
      let bytes;
      try { bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0)); }
      catch (_) { out.innerHTML = '<div class="error">النص ليس Base64 صالحًا.</div>'; return; }
      const pem = '-----BEGIN CERTIFICATE-----\n' + wrap(body) + '\n-----END CERTIFICATE-----';
      const fp = hex(await crypto.subtle.digest('SHA-256', bytes));
      out.innerHTML = `
        <div class="result">
          <div class="r-head">${icon('check', 17)} الشهادة مقروءة</div>
          <div class="r-stats">
            <span>الحجم: <b>${bytes.length}</b> بايت</span>
            <span>طول Base64: <b>${body.length}</b> حرفًا</span>
          </div>
          <div class="field" style="margin:0">
            <label>بصمة SHA-256</label>
            <div class="r-name" dir="ltr" style="font-family:ui-monospace,monospace;font-size:12px;color:var(--text);word-break:break-all">${fp}</div>
          </div>
          <div class="field" style="margin:0">
            <label>PEM جاهز</label>
            <textarea id="pem" rows="6" readonly dir="ltr" style="font-family:ui-monospace,monospace;font-size:12px">${pem}</textarea>
          </div>
          <div class="field" style="margin:0">
            <label>Base64 خام (سطر واحد)</label>
            <textarea id="raw" rows="3" readonly dir="ltr" style="font-family:ui-monospace,monospace;font-size:12px">${body}</textarea>
          </div>
          <div class="r-actions">
            <button class="btn btn-primary" id="cpPem">نسخ PEM</button>
            <button class="btn btn-ghost" id="cpRaw">نسخ Base64</button>
            <button class="btn btn-ghost" id="cpFp">نسخ البصمة</button>
          </div>
        </div>`;
      out.querySelector('#cpPem').onclick = () => copyText(pem);
      out.querySelector('#cpRaw').onclick = () => copyText(body);
      out.querySelector('#cpFp').onclick = () => copyText(fp);
    };
  },
};
