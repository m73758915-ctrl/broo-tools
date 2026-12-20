/* أدوات واجهة مشتركة: أيقونات، تنبيهات، تنزيل، شريط تقدّم، حماية النصوص. */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const PATHS = {
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  download: '<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  merge: '<path d="M8 3v6a3 3 0 0 0 3 3h8"/><path d="m16 9 3 3-3 3"/><path d="M8 21v-6a3 3 0 0 1 3-3"/>',
  split: '<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8 7.5 19 17"/><path d="M8 16.5 19 7"/>',
  compress: '<path d="M4 9h5V4"/><path d="M20 9h-5V4"/><path d="M4 15h5v5"/><path d="M20 15h-5v5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m5 18 5-5 4 4 2-2 3 3"/>',
  text: '<path d="M4 6h16"/><path d="M4 12h10"/><path d="M4 18h13"/>',
  code: '<path d="m8 6-5 6 5 6"/><path d="m16 6 5 6-5 6"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M6 7v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7"/>',
  rotate: '<path d="M21 8V4h-4"/><path d="M20 4a9 9 0 1 0 1.6 8"/>',
  chevronStart: '<path d="m14 6-6 6 6 6"/>',
  chevronEnd: '<path d="m10 6 6 6-6 6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  shield: '<path d="M12 3 5 6v6c0 4.5 3 7.6 7 9 4-1.4 7-4.5 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  x: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>',
  imgStack: '<rect x="8" y="3" width="13" height="13" rx="2"/><path d="M16 20H6a2 2 0 0 1-2-2V7"/><path d="m11 10 1.6 1.6L15.5 8"/>',
  palette: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9.5" cy="15" r="1.2" fill="currentColor"/><path d="M15 15h3.5a2 2 0 0 1 0 4H15"/>',
  calc: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8"/><path d="M8 12h.01"/><path d="M12 12h.01"/><path d="M16 12h.01"/><path d="M8 16h.01"/><path d="M12 16h.01"/><path d="M16 16h.01"/>',
  sparkle: '<path d="M12 3v4"/><path d="M12 17v4"/><path d="M3 12h4"/><path d="M17 12h4"/><path d="m6.5 6.5 2.5 2.5"/><path d="m15 15 2.5 2.5"/><path d="m17.5 6.5-2.5 2.5"/><path d="m9 15-2.5 2.5"/>',
};

export function icon(name, size = 18, cls = '') {
  const p = PATHS[name] || PATHS.file;
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export function fmtBytes(n) {
  if (!n) return '٠ بايت';
  const units = ['بايت', 'كيلوبايت', 'ميغابايت', 'غيغابايت'];
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), units.length - 1);
  const v = n / Math.pow(1024, i);
  const s = i === 0 ? String(Math.round(v)) : v.toFixed(v < 10 ? 2 : 1);
  return s + ' ' + units[i];
}

export function fmtInt(n) {
  return new Intl.NumberFormat('en-US').format(n);
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return url;
}

export function toast(msg, type = '') {
  const box = document.getElementById('toasts');
  if (!box) return;
  const t = el(`<div class="toast ${type}">${esc(msg)}</div>`);
  box.appendChild(t);
  setTimeout(() => {
    t.style.opacity = '0';
    t.style.transform = 'translateY(6px)';
    t.style.transition = 'opacity .2s, transform .2s';
    setTimeout(() => t.remove(), 220);
  }, 3800);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('تم النسخ.', 'ok');
    return true;
  } catch (_) {
    toast('تعذّر النسخ — حدّد النص وانسخه يدويًا.', 'err');
    return false;
  }
}

export function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) {
    btn.dataset.label = btn.textContent;
    btn.disabled = true;
    btn.textContent = label || 'جارٍ العمل…';
  } else {
    btn.disabled = false;
    if (btn.dataset.label) btn.textContent = btn.dataset.label;
  }
}

export function progressBar() {
  const root = el(`<div class="progress"><div class="bar"><i></i></div><div class="p-label"></div></div>`);
  const fill = root.querySelector('i');
  const label = root.querySelector('.p-label');
  return {
    root,
    show(text) { root.classList.add('on'); if (text) label.textContent = text; },
    set(done, total, text) {
      root.classList.add('on');
      fill.style.width = Math.max(0, Math.min(100, (done / total) * 100)) + '%';
      label.textContent = text || `${done} / ${total}`;
    },
    hide() { root.classList.remove('on'); fill.style.width = '0%'; },
  };
}

export function errorBox(msg) {
  return el(`<div class="error">${esc(msg)}</div>`);
}

export function noticeBox(html) {
  return el(`<div class="notice">${html}</div>`);
}

/** أرقام عربية إلى لاتينية (يقبل ٠-٩ والفاصلة العربية) — لحقول النطاقات. */
export function normalizeDigits(s) {
  return String(s)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[،؛]/g, ',');
}
