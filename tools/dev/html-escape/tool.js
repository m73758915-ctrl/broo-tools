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

const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(s, all) {
  let out = s.replace(/[&<>"']/g, (c) => MAP[c]);
  if (all) out = out.replace(/[\u00A0-\uFFFF]/g, (c) => '&#' + c.codePointAt(0) + ';');
  return out;
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0', copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–', laquo: '«', raquo: '»', times: '×', divide: '÷', euro: '€', pound: '£', yen: '¥', deg: '°', middot: '·', bull: '•', rlm: '\u200F', lrm: '\u200E' };

function unescapeHtml(s) {
  return s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (whole, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10FFFF) return whole;
      try { return String.fromCodePoint(code); } catch (_) { return whole; }
    }
    const v = NAMED[body];
    return v === undefined ? whole : v;
  });
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الاتجاه</div>
        <div class="seg" id="mode">
          <button data-mode="enc" class="is-active">هروب الرموز</button>
          <button data-mode="dec">إعادة إلى نص</button>
        </div>
        <div class="field" style="margin-top:18px">
          <label for="in">النص</label>
          <textarea id="in" rows="7" spellcheck="false" dir="ltr" placeholder="&lt;a href=&quot;رابط&quot;&gt;اضغط هنا&lt;/a&gt;"></textarea>
        </div>
        <div class="actions">
          <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)" id="all-wrap">
            <input type="checkbox" id="all"> هروب كل المحارف غير اللاتينية أيضًا (كيانات عشرية)
          </label>
        </div>
        <div class="field">
          <label for="out">النتيجة</label>
          <textarea id="out" rows="7" readonly spellcheck="false" dir="ltr" placeholder="ستظهر النتيجة هنا…"></textarea>
        </div>
        <div class="kv" id="stats"></div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ</button>
          <button class="btn btn-ghost" id="swap">${icon('rotate', 17)} عكس الاتجاه</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), out = $('#out'), stats = $('#stats');
    let mode = 'enc';

    function run() {
      const raw = input.value;
      if (!raw) { out.value = ''; stats.textContent = ''; return; }
      out.value = mode === 'enc' ? escapeHtml(raw, $('#all').checked) : unescapeHtml(raw);
      const changed = mode === 'enc' ? (out.value.match(/&(#?\w+);/g) || []).length : 0;
      stats.innerHTML = `<span>طول المُدخل: <b>${fmtInt(raw.length)}</b></span><span>طول الناتج: <b>${fmtInt(out.value.length)}</b></span>${mode === 'enc' ? `<span>كيانات: <b>${fmtInt(changed)}</b></span>` : ''}`;
    }

    ws.querySelectorAll('#mode button').forEach((b) => {
      b.onclick = () => {
        mode = b.dataset.mode;
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x === b));
        $('#all-wrap').hidden = mode !== 'enc';
        run();
      };
    });
    input.addEventListener('input', run);
    $('#all').onchange = run;
    $('#copy').onclick = () => copyText(out.value);
    $('#swap').onclick = () => {
      const previous = out.value;
      mode = mode === 'enc' ? 'dec' : 'enc';
      ws.querySelectorAll('#mode button').forEach((x) => x.classList.toggle('is-active', x.dataset.mode === mode));
      $('#all-wrap').hidden = mode !== 'enc';
      input.value = previous;
      run();
    };
    $('#clear').onclick = () => { input.value = ''; run(); input.focus(); };
  },
};
