import { el, icon, toast, downloadBlob, normalizeDigits, fmtInt } from '/js/core/ui.js';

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

const SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/',
};
const SIMILAR = /[il1Lo0O]/g;

function randomInt(max) {
  if (max <= 0) return 0;
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  let v;
  do {
    crypto.getRandomValues(buf);
    v = buf[0];
  } while (v >= limit);
  return v % max;
}

function make(length, opts) {
  let pool = '';
  const must = [];
  Object.entries(SETS).forEach(([key, chars]) => {
    if (!opts[key]) return;
    const clean = opts.noSimilar ? chars.replace(SIMILAR, '') : chars;
    if (!clean) return;
    pool += clean;
    must.push(clean[randomInt(clean.length)]);
  });
  if (!pool) return '';
  const chars = must.slice(0, length);
  while (chars.length < length) chars.push(pool[randomInt(pool.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function strength(bits) {
  if (bits < 40) return ['ضعيفة', '#ff7a7a'];
  if (bits < 60) return ['متوسطة', '#e9c98b'];
  if (bits < 80) return ['قوية', '#a8e05f'];
  return ['قوية جدًا', '#35e6c4'];
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> إعدادات كلمة المرور</div>
        <div class="field">
          <label for="len">الطول: <b id="len-val" dir="ltr">20</b></label>
          <input type="range" id="len" min="8" max="64" value="20" style="width:100%">
        </div>
        <div class="row-2">
          <div class="field">
            <label>المكوّنات</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)"><input type="checkbox" id="lower" checked> أحرف صغيرة</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)"><input type="checkbox" id="upper" checked> أحرف كبيرة</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)"><input type="checkbox" id="digits" checked> أرقام</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)"><input type="checkbox" id="symbols"> رموز</label>
          </div>
          <div class="field">
            <label>خيارات</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)"><input type="checkbox" id="noSimilar"> استبعاد الحروف المتشابهة (l/1/O/0)</label>
            <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">عدد الكلمات: <input type="number" id="count" min="1" max="20" value="3" style="width:80px" inputmode="numeric"></label>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('lock', 18)} توليد</button>
          <button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ الكل</button>
          <button class="btn btn-ghost" id="dl">${icon('download', 17)} تنزيل</button>
        </div>
        <div class="err-host"></div>
        <div class="field" style="margin-top:16px">
          <label for="out">كلمات المرور</label>
          <textarea id="out" rows="7" readonly spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace"></textarea>
        </div>
        <div class="kv" id="stats"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const out = $('#out'), stats = $('#stats'), errHost = $('.err-host');

    function opts() {
      return {
        lower: $('#lower').checked,
        upper: $('#upper').checked,
        digits: $('#digits').checked,
        symbols: $('#symbols').checked,
        noSimilar: $('#noSimilar').checked,
      };
    }

    function generate() {
      errHost.replaceChildren();
      const o = opts();
      if (!o.lower && !o.upper && !o.digits && !o.symbols) {
        errHost.replaceChildren(el('<div class="error">اختر مكوّنًا واحدًا على الأقل.</div>'));
        out.value = '';
        stats.textContent = '';
        return;
      }
      const length = parseInt($('#len').value, 10) || 20;
      let count = parseInt(normalizeDigits($('#count').value), 10);
      if (!Number.isFinite(count) || count < 1) count = 1;
      if (count > 20) count = 20;
      $('#count').value = String(count);
      const list = [];
      for (let i = 0; i < count; i++) list.push(make(length, o));
      out.value = list.join('\n');
      let poolSize = 0;
      Object.entries(SETS).forEach(([key, chars]) => {
        if (!o[key]) return;
        const clean = o.noSimilar ? chars.replace(SIMILAR, '') : chars;
        poolSize += clean.length;
      });
      const bits = Math.round(length * Math.log2(poolSize || 1));
      const [label, color] = strength(bits);
      stats.innerHTML = `<span>الطول: <b>${fmtInt(length)}</b></span><span>احتمالات التخمين: <b>${fmtInt(bits)} بت</b></span><span>القوة: <b style="color:${color}">${label}</b></span>`;
    }

    $('#len').oninput = () => { $('#len-val').textContent = $('#len').value; generate(); };
    ['#lower', '#upper', '#digits', '#symbols', '#noSimilar'].forEach((s) => { $(s).onchange = generate; });
    $('#count').oninput = generate;
    $('#go').onclick = generate;
    $('#copy').onclick = () => copyText(out.value);
    $('#dl').onclick = () => {
      if (!out.value) { toast('لا توجد كلمات مرور لتنزيلها.', 'err'); return; }
      downloadBlob(new Blob([out.value + '\n'], { type: 'text/plain;charset=utf-8' }), 'كلمات-مرور.txt');
    };
    generate();
  },
};
