import { el, icon, toast, fmtInt } from '/js/core/ui.js';

function copyText(text) {
  if (!text) { toast('لا يوجد نص لنسخه.', 'err'); return; }
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast('تم النسخ.', 'ok'), () => toast('تعذّر النسخ.', 'err'));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('تم النسخ.', 'ok'); } catch (_) { toast('تعذّر النسخ.', 'err'); }
    ta.remove();
  }
}

const enc = new TextEncoder();

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الاتجاه</div>
        <div class="seg" id="mode">
          <button data-mode="enc" class="is-active">نص ← ثنائي</button>
          <button data-mode="dec">ثنائي ← نص</button>
        </div>
        <div class="field" style="margin-top:18px">
          <label for="in" id="in-label">النص</label>
          <textarea id="in" rows="6" spellcheck="false" dir="auto" placeholder="مرحبا"></textarea>
        </div>
        <div class="actions">
          <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
            <input type="checkbox" id="spaced" checked> فصل كل بايت بمسافة
          </label>
          <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
            <input type="checkbox" id="group"> تجميع كل 8 بايتات في سطر
          </label>
          <button class="btn btn-ghost" id="swap">${icon('rotate', 17)} عكس الاتجاه</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:14px">
          <label for="out">النتيجة</label>
          <textarea id="out" rows="8" readonly spellcheck="false" dir="ltr" placeholder="ستظهر النتيجة هنا…" style="font-family:ui-monospace,monospace"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), errHost = $('.err-host'), stats = $('#stats');
    let mode = 'enc';

    function run() {
      errHost.replaceChildren();
      const raw = input.value;
      if (!raw) { out.value = ''; stats.textContent = ''; return; }
      if (mode === 'enc') {
        const bytes = enc.encode(raw);
        const parts = Array.from(bytes).map((b) => b.toString(2).padStart(8, '0'));
        let text;
        if ($('#group').checked) {
          const chunks = [];
          for (let i = 0; i < parts.length; i += 8) chunks.push(parts.slice(i, i + 8).join($('#spaced').checked ? ' ' : ''));
          text = chunks.join('\n');
        } else {
          text = parts.join($('#spaced').checked ? ' ' : '');
        }
        out.value = text;
        stats.innerHTML = `<span>الأحرف: <b>${fmtInt(raw.length)}</b></span><span>البايتات: <b>${fmtInt(bytes.length)}</b></span><span>البتات: <b>${fmtInt(bytes.length * 8)}</b></span>`;
      } else {
        const clean = raw.replace(/[^01]/g, '');
        if (!clean) {
          out.value = ''; stats.textContent = '';
          errHost.replaceChildren(el('<div class="error">لا توجد أصفار وآحاد في النص.</div>'));
          return;
        }
        if (clean.length % 8 !== 0) {
          out.value = ''; stats.textContent = '';
          errHost.replaceChildren(el(`<div class="error">عدد البتات (${fmtInt(clean.length)}) ليس من مضاعفات 8، فلا تكوّن بايتات كاملة.</div>`));
          return;
        }
        const bytes = new Uint8Array(clean.length / 8);
        for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 8, i * 8 + 8), 2);
        try {
          out.value = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          stats.innerHTML = `<span>البايتات: <b>${fmtInt(bytes.length)}</b></span><span>الأحرف: <b>${fmtInt(Array.from(out.value).length)}</b></span>`;
        } catch (_) {
          out.value = '';
          stats.textContent = '';
          errHost.replaceChildren(el('<div class="error">البايتات لا تكوّن نصًا صالحًا بترميز UTF-8.</div>'));
        }
      }
    }

    ws.querySelectorAll('#mode button').forEach((b) => {
      b.onclick = () => {
        mode = b.dataset.mode;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === b));
        $('#in-label').textContent = mode === 'enc' ? 'النص' : 'الثنائي (أصفار وآحاد)';
        input.placeholder = mode === 'enc' ? 'مرحبا' : '1001101011011101…';
        run();
      };
    });
    input.addEventListener('input', run);
    $('#spaced').onchange = run;
    $('#group').onchange = run;
    $('#swap').onclick = () => {
      const previous = out.value;
      mode = mode === 'enc' ? 'dec' : 'enc';
      ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x.dataset.mode === mode));
      $('#in-label').textContent = mode === 'enc' ? 'النص' : 'الثنائي (أصفار وآحاد)';
      input.value = previous;
      run();
    };
    $('#copy').onclick = () => copyText(out.value);
    $('#clear').onclick = () => { input.value = ''; run(); input.focus(); };
    input.value = 'مرحبا';
    run();
  },
};
