import { el, icon, esc, downloadBlob, toast, fmtInt } from '/js/core/ui.js';

const FILE_NAME = 'slug.txt';


const AR2LAT = {
  'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ٱ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h',
  'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't',
  'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h',
  'و': 'w', 'ي': 'y', 'ى': 'a', 'ة': 'h', 'ء': '', 'ئ': '', 'ؤ': '', 'ﻻ': 'la', 'لا': 'la', 'پ': 'p',
  'چ': 'ch', 'ژ': 'zh', 'گ': 'g', 'ڤ': 'v',
};



function compute(text, root) {
  const active = root.querySelector('#sep .is-active');
  const sep = active ? active.dataset.v : '-';
  const on = (id) => root.querySelector('#' + id).checked;
  const maxEl = root.querySelector('#max');
  const maxLen = Math.max(10, Math.min(200, parseInt(maxEl.value, 10) || 60));
  let s = text.replace(/[\u064B-\u065F\u0670\u0640\u200B-\u200F\uFEFF]/g, '');
  s = s.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
  if (on('translit')) {
    s = Array.from(s).map((c) => (AR2LAT[c] !== undefined ? AR2LAT[c] : c)).join('');
  }
  s = s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  if (on('lower')) s = s.toLowerCase();
  s = s.replace(/[^A-Za-z0-9\u0600-\u06FF]+/g, sep);
  const sepRe = sep === '-' ? /-+/g : /_+/g;
  s = s.replace(sepRe, sep);
  const edge = sep === '-' ? /^-+|-+$/g : /^_+|_+$/g;
  s = s.replace(edge, '');
  if (s.length > maxLen) {
    s = s.slice(0, maxLen).replace(edge, '');
  }
  const parts = s ? s.split(sep).length : 0;
  return {
    out: s,
    stats: [
      ['طول الرابط', fmtInt(s.length)],
      ['عدد المقاطع', fmtInt(parts)],
      ['الحد الأقصى', fmtInt(maxLen)],
    ],
  };
}


function copyText(value) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(value);
  return Promise.reject(new Error('no-clipboard'));
}

function renderResult(r, host) {
  if (r.notice) {
    host.replaceChildren(el('<div class="notice">' + esc(r.notice) + '</div>'));
    return;
  }
  const stats = (r.stats || [])
    .map((s) => '<span>' + esc(s[0]) + ': <b>' + esc(String(s[1])) + '</b></span>')
    .join('');
  const box = el(
    '<div class="result">' +
      '<div class="r-head">' + icon('check', 17) + ' ' + esc(r.head || 'النتيجة جاهزة') + '</div>' +
      (stats ? '<div class="r-stats">' + stats + '</div>' : '') +
      '<div class="out-body"></div>' +
      '<div class="r-actions">' +
        '<button class="btn btn-primary" id="copy" type="button">' + icon('file', 17) + ' نسخ النتيجة</button>' +
        '<button class="btn btn-ghost" id="dl" type="button">' + icon('download', 17) + ' تنزيل ملف نصي</button>' +
      '</div>' +
    '</div>');
  const body = box.querySelector('.out-body');
  if (r.html) {
    body.innerHTML = r.html;
  } else {
    const ta = el('<textarea readonly dir="auto" rows="9" spellcheck="false"></textarea>');
    ta.value = r.out || '';
    body.appendChild(ta);
  }
  const copyValue = r.copyText != null ? r.copyText : (r.out || '');
  box.querySelector('#copy').onclick = () => {
    copyText(copyValue)
      .then(() => toast('تم نسخ النتيجة إلى الحافظة.', 'ok'))
      .catch(() => toast('لم يسمح المتصفح بالنسخ — حدّد النص وانسخه يدويًا.', 'err'));
  };
  box.querySelector('#dl').onclick = () => {
    downloadBlob(new Blob([r.out || copyValue || ''], { type: 'text/plain;charset=utf-8' }), r.name || FILE_NAME);
    toast('بدأ تنزيل الملف النصي.', 'ok');
  };
  host.replaceChildren(box);
}

export default {
  mount(root) {
    root.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> مولّد الروابط (slug)</div>
        <p class="panel-sub">يحوّل النص إلى رابط من حروف لاتينية صغيرة وأرقام فقط، ويستبدل المسافات بشرطة.</p>
        <div class="field">
          <label for="in">النص</label>
          <textarea id="in" dir="auto" rows="5" spellcheck="false" placeholder="اكتب عنوانًا هنا… مثل: أفضل ١٠ أدوات عربية"></textarea>
          <span class="hint">مع تفعيل التحويل الصوتي تصبح «أدوات برو» → adwat-brw حسب الحروف.</span>
        </div>
        <div class="field">
          <label>الفاصل</label>
          <div class="seg" id="sep"><button type="button" data-v="-" class="is-active">شرطة ( - )</button><button type="button" data-v="_">سفلي ( _ )</button></div>
        </div>
        <div class="field">
          <label>خيارات</label>
          <div style="display:flex;gap:16px;flex-wrap:wrap"><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="translit" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> تحويل الحروف العربية إلى لاتينية</label><label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted);cursor:pointer"><input type="checkbox" id="lower" checked style="width:16px;height:16px;accent-color:#35e6c4;cursor:pointer"> أحرف صغيرة</label></div>
        </div>
        <div class="field">
          <label for="max">أقصى طول للرابط</label>
          <input type="number" id="max" value="60" min="10" max="200" step="1" style="max-width:150px">
          <span class="hint">الحد الافتراضي ٦٠ محرفًا — يكفي لعناوين صفحات واضحة.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go" type="button">${icon('text', 18)} توليد الرابط</button>
          <button class="btn btn-ghost" id="clear" type="button">مسح</button>
        </div>
        <div class="out-host"></div>
      </section>`));
    const host = root.querySelector('.out-host');
    const go = root.querySelector('#go');
    const clear = root.querySelector('#clear');
    const inputs = () => Array.from(root.querySelectorAll('textarea:not([readonly]), input[type=text], input[type=search]'));
    const hasInput = () => {
      const e = root.querySelector('#in');
      return !!(e && e.value.length);
    };

    const run = () => {
      const text = (root.querySelector('#in') ? root.querySelector('#in').value : '');
      if (!false && !text.length) {
        host.replaceChildren(el('<div class="notice">اكتب أو الصق النص في الحقل أعلاه أولًا لتظهر النتيجة.</div>'));
        return;
      }
      let r;
      try {
        r = compute(text, root);
      } catch (err) {
        host.replaceChildren(el('<div class="error">' + esc(err && err.message ? err.message : 'تعذّر تنفيذ العملية.') + '</div>'));
        return;
      }
      renderResult(r, host);
    };

    if (go) go.onclick = run;
    if (clear) clear.onclick = () => {
      inputs().forEach((n) => { n.value = ''; });
      host.replaceChildren();
      const first = root.querySelector('#in');
      if (first) first.focus();
    };
    root.querySelectorAll('.seg').forEach((seg) => {
      seg.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b || !seg.contains(b)) return;
        seg.querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
        if (hasInput() || false) run();
      });
    });
    root.querySelectorAll('input[type=checkbox], select, input[type=number], input[type=text], input[type=search]').forEach((n) => {
      n.addEventListener('change', () => { if (false || false || hasInput()) run(); });
    });
    const inEl = root.querySelector('#in');
    if (false && inEl) inEl.addEventListener('input', run);
    if (false) run();
  },
};
