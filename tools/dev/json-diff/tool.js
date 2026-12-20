import { el, icon, esc, toast, fmtInt } from '/js/core/ui.js';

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

const show = (v) => {
  if (v === undefined) return '—';
  const s = typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v);
  return s.length > 160 ? s.slice(0, 160) + '…' : s;
};

function walk(a, b, path, out) {
  if (a === b) return;
  const bothObjects = a && b && typeof a === 'object' && typeof b === 'object';
  if (bothObjects && Array.isArray(a) === Array.isArray(b)) {
    if (Array.isArray(a)) {
      const n = Math.max(a.length, b.length);
      for (let i = 0; i < n; i++) {
        if (i >= a.length) out.push({ type: 'added', path: `${path}[${i}]`, b: b[i] });
        else if (i >= b.length) out.push({ type: 'removed', path: `${path}[${i}]`, a: a[i] });
        else walk(a[i], b[i], `${path}[${i}]`, out);
      }
    } else {
      const keys = [];
      Object.keys(a).forEach((k) => { if (!keys.includes(k)) keys.push(k); });
      Object.keys(b).forEach((k) => { if (!keys.includes(k)) keys.push(k); });
      keys.forEach((k) => {
        const p = path ? `${path}.${k}` : k;
        if (!(k in a)) out.push({ type: 'added', path: p, b: b[k] });
        else if (!(k in b)) out.push({ type: 'removed', path: p, a: a[k] });
        else walk(a[k], b[k], p, out);
      });
    }
    return;
  }
  out.push({ type: 'changed', path: path || '$', a, b });
}

const COLORS = {
  added: ['rgba(53,230,196,.14)', '#a9f4e4', 'أُضيف'],
  removed: ['rgba(255,122,122,.14)', '#ffb8b8', 'حُذف'],
  changed: ['rgba(233,201,139,.14)', '#f0dcb4', 'تغيّر'],
};

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> الكائنان</div>
        <div class="row-2">
          <div class="field">
            <label for="in">JSON الأصلي</label>
            <textarea id="in" rows="9" spellcheck="false" dir="ltr" placeholder='{"name":"A","count":1}'></textarea>
          </div>
          <div class="field">
            <label for="in2">JSON الجديد</label>
            <textarea id="in2" rows="9" spellcheck="false" dir="ltr" placeholder='{"name":"A","count":2}'></textarea>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('merge', 18)} قارن</button>
          <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;color:var(--muted)">
            <input type="checkbox" id="order"> تجاهل ترتيب المفاتيح
          </label>
          <button class="btn btn-ghost" id="clear">مسح</button>
        </div>
        <div class="err-host"></div>
        <div class="kv" id="stats" style="margin-top:12px"></div>
        <div class="out-host" style="margin-top:12px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const a = $('#in'), b = $('#in2'), outHost = $('.out-host'), stats = $('#stats'), errHost = $('.err-host');

    function run() {
      errHost.replaceChildren();
      outHost.replaceChildren();
      stats.textContent = '';
      if (!a.value.trim() || !b.value.trim()) { toast('ألصق الكائنين أولًا.', 'err'); return; }
      let A, B;
      try {
        A = JSON.parse(a.value);
      } catch (_) {
        errHost.replaceChildren(el('<div class="error">JSON الأصلي غير صالح. استخدم أداة «تنسيق JSON» لمعرفة موضع الخطأ.</div>'));
        return;
      }
      try {
        B = JSON.parse(b.value);
      } catch (_) {
        errHost.replaceChildren(el('<div class="error">JSON الجديد غير صالح. استخدم أداة «تنسيق JSON» لمعرفة موضع الخطأ.</div>'));
        return;
      }
      if ($('#order').checked) {
        const sort = (v) => {
          if (Array.isArray(v)) return v.map(sort);
          if (v && typeof v === 'object') {
            const o = {};
            Object.keys(v).sort().forEach((k) => { o[k] = sort(v[k]); });
            return o;
          }
          return v;
        };
        A = sort(A);
        B = sort(B);
      }
      const diffs = [];
      walk(A, B, '', diffs);
      const counts = { added: 0, removed: 0, changed: 0 };
      diffs.forEach((d) => { counts[d.type]++; });
      stats.innerHTML = `<span>أُضيف: <b style="color:#a9f4e4">${fmtInt(counts.added)}</b></span><span>حُذف: <b style="color:#ffb8b8">${fmtInt(counts.removed)}</b></span><span>تغيّر: <b style="color:#f0dcb4">${fmtInt(counts.changed)}</b></span>`;
      if (!diffs.length) {
        outHost.appendChild(el('<div class="notice">الكائنان متطابقان تمامًا.</div>'));
        return;
      }
      const box = el('<div class="panel" style="padding:6px 0"></div>');
      diffs.slice(0, 500).forEach((d) => {
        const [bg, fg, label] = COLORS[d.type];
        const value = d.type === 'added' ? show(d.b) : d.type === 'removed' ? show(d.a) : `${show(d.a)} ← ${show(d.b)}`;
        box.appendChild(el(`
          <div class="frow" style="border:0;background:${bg};margin:2px 8px;border-radius:10px;padding:9px 12px">
            <span class="f-ico" style="color:${fg};font-size:12px;font-weight:700">${label}</span>
            <div class="f-main">
              <div class="f-name" dir="ltr" style="font-family:ui-monospace,monospace;font-size:12.5px">${esc(d.path || '$')}</div>
              <div class="f-meta"><span dir="ltr" style="word-break:break-word">${esc(value)}</span></div>
            </div>
          </div>`));
      });
      if (diffs.length > 500) box.appendChild(el('<div class="notice">أُظهرت أول 500 فرق فقط.</div>'));
      outHost.appendChild(box);
    }

    $('#go').onclick = run;
    $('#clear').onclick = () => { a.value = ''; b.value = ''; outHost.replaceChildren(); stats.textContent = ''; errHost.replaceChildren(); };
  },
};
