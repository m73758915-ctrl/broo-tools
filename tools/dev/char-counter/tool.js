import { el, icon, fmtInt, fmtBytes, toast } from '/js/core/ui.js';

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

let segmenter = null;
try {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) segmenter = new Intl.Segmenter('ar', { granularity: 'grapheme' });
} catch (_) { segmenter = null; }

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> النص</div>
        <div class="field">
          <textarea id="in" rows="10" spellcheck="false" placeholder="اكتب أو ألصق النص هنا…"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ النص</button>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="info-grid" id="grid" style="margin-top:18px"></div>
        <div class="kv" id="extra" style="margin-top:16px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), grid = $('#grid'), extra = $('#extra');

    function card(label, value) {
      return `<div class="info-card"><h3>${icon('text', 15)} ${label}</h3><p style="font-size:22px;font-weight:700;color:var(--text)" dir="ltr">${value}</p></div>`;
    }

    function run() {
      const text = input.value;
      const codePoints = Array.from(text).length;
      const graphemes = segmenter ? Array.from(segmenter.segment(text)).length : codePoints;
      const noSpaces = Array.from(text.replace(/\s/g, '')).length;
      const words = text.trim() ? (text.trim().match(/[^\s]+/g) || []).length : 0;
      const lines = text ? text.split(/\r\n|\r|\n/).length : 0;
      const bytes = new TextEncoder().encode(text).length;
      const paragraphs = text.trim() ? text.split(/\n\s*\n/).filter((p) => p.trim()).length : 0;
      grid.innerHTML = [
        card('الأحرف (يونيكود)', fmtInt(codePoints)),
        card('الأحرف المرئية', fmtInt(graphemes)),
        card('بدون مسافات', fmtInt(noSpaces)),
        card('الكلمات', fmtInt(words)),
        card('الأسطر', fmtInt(lines)),
        card('الحجم بالبايت', fmtBytes(bytes)),
      ].join('');
      extra.innerHTML = `<span>وحدات الترميز الداخلية: <b>${fmtInt(text.length)}</b></span><span>الفقرات: <b>${fmtInt(paragraphs)}</b></span><span>متوسط طول الكلمة: <b>${fmtInt(words ? Math.round(codePoints / words) : 0)}</b></span>`;
    }

    input.addEventListener('input', run);
    $('#clear').onclick = () => { input.value = ''; run(); input.focus(); };
    $('#copy').onclick = () => copyText(input.value);
    run();
  },
};
