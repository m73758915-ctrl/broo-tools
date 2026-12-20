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

const FLAGS = [['g', 'عام'], ['i', 'تجاهل حالة الأحرف'], ['m', 'متعدد الأسطر'], ['s', 'النقطة تشمل الأسطر'], ['u', 'يونيكود']];

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> التعبير النمطي</div>
        <div class="field">
          <label for="pat">النمط (بدون الشرطتين المائلتين)</label>
          <input type="text" id="pat" dir="ltr" spellcheck="false" placeholder="\\b\\d{3}-\\d{4}\\b" style="font-family:ui-monospace,monospace">
        </div>
        <div class="actions" id="flags"></div>
        <div class="field" style="margin-top:16px">
          <label for="txt">النص المراد اختباره</label>
          <textarea id="txt" rows="7" spellcheck="false" dir="auto" placeholder="اتصل على 555-1234 أو 555-9876">اتصل على 555-1234 أو 555-9876</textarea>
        </div>
        <div class="err-host"></div>
        <div class="kv" id="count" style="margin-top:6px"></div>
        <div class="field" style="margin-top:14px">
          <label>النص مع تلوين المطابقات</label>
          <div id="hl" class="panel" style="padding:14px;max-height:280px;overflow:auto;white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,monospace;font-size:13.5px;line-height:1.9"></div>
        </div>
        <div class="out-host"></div>
        <div class="panel-title" style="margin-top:26px"><span class="step">٢</span> الاستبدال (اختياري)</div>
        <div class="field">
          <label for="rep">النص البديل</label>
          <input type="text" id="rep" dir="ltr" spellcheck="false" placeholder="[رقم]">
          <span class="hint">يمكن استخدام $1 و$2 للإشارة إلى المجموعات.</span>
        </div>
        <div class="field">
          <label for="rep-out">النتيجة بعد الاستبدال</label>
          <textarea id="rep-out" rows="4" readonly spellcheck="false" placeholder="—"></textarea>
        </div>
        <div class="actions">
          <button class="btn btn-ghost" id="copy-rep">${icon('layers', 17)} نسخ الناتج</button>
        </div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const pat = $('#pat'), txt = $('#txt'), hl = $('#hl'), countEl = $('#count'), errHost = $('.err-host');
    const rep = $('#rep'), repOut = $('#rep-out'), outHost = $('.out-host');
    const active = new Set(['g', 'i']);

    FLAGS.forEach(([f, label]) => {
      const id = 'flag-' + f;
      const wrap = el(`<label style="display:inline-flex;gap:7px;align-items:center;font-size:13px;color:var(--muted);margin-inline-end:14px">
        <input type="checkbox" id="${id}" ${active.has(f) ? 'checked' : ''}> <b dir="ltr">${f}</b> ${label}
      </label>`);
      wrap.querySelector('input').onchange = (e) => {
        if (e.target.checked) active.add(f); else active.delete(f);
        run();
      };
      $('#flags').appendChild(wrap);
    });

    function flags() { return FLAGS.filter(([f]) => active.has(f)).map(([f]) => f).join(''); }

    function arabizeError(msg) {
      if (/Unterminated group/i.test(msg)) return 'قوس غير مغلق.';
      if (/Unterminated character class/i.test(msg)) return 'قوس مربع غير مغلق.';
      if (/Nothing to repeat/i.test(msg)) return 'لا يوجد شيء قابل للتكرار قبل علامة التكرار.';
      if (/Invalid group/i.test(msg)) return 'بنية مجموعة غير صالحة.';
      if (/Invalid escape/i.test(msg)) return 'هروب (\\\\) غير صالح.';
      return 'تحقّق من الأقواس والرموز الخاصة.';
    }

    function run() {
      errHost.replaceChildren();
      outHost.replaceChildren();
      hl.textContent = '';
      countEl.textContent = '';
      repOut.value = '';
      const source = txt.value;
      if (!pat.value) { hl.textContent = source; return; }
      let re;
      try {
        re = new RegExp(pat.value, flags());
      } catch (err) {
        errHost.replaceChildren(el(`<div class="error">التعبير غير صالح: ${esc(arabizeError(err.message))}</div>`));
        hl.textContent = source;
        return;
      }
      const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
      const matches = [];
      let m;
      let guard = 0;
      while ((m = global.exec(source)) !== null) {
        matches.push({ index: m.index, value: m[0], groups: m.slice(1) });
        if (m[0] === '') global.lastIndex++;
        if (++guard > 5000) break;
      }
      countEl.innerHTML = `<span>عدد المطابقات: <b>${fmtInt(matches.length)}</b></span>${matches.length > 5000 ? '<span>أُظهرت أول 5000 مطابقة فقط</span>' : ''}`;

      if (!matches.length) {
        hl.textContent = source || '—';
        return;
      }
      let html = '';
      let last = 0;
      matches.slice(0, 2000).forEach((mm) => {
        html += esc(source.slice(last, mm.index));
        html += `<mark style="background:rgba(53,230,196,.32);color:#eafffa;border-radius:4px;padding:0 2px;outline:1px solid rgba(53,230,196,.5)">${esc(mm.value) || '∅'}</mark>`;
        last = mm.index + mm.value.length;
      });
      html += esc(source.slice(last));
      hl.innerHTML = html || '—';

      const box = el('<div class="panel" style="padding:6px 0"></div>');
      matches.slice(0, 200).forEach((mm, i) => {
        const groups = mm.groups.length
          ? `<div class="f-meta" style="margin-top:4px">${mm.groups.map((g, gi) => `<span>المجموعة ${gi + 1}: <b dir="ltr">${esc(g === undefined ? '—' : g)}</b></span>`).join('')}</div>`
          : '';
        box.appendChild(el(`
          <div class="frow" style="border:0;background:transparent;padding:9px 14px">
            <span class="f-ico">${icon('search', 15)}</span>
            <div class="f-main">
              <div class="f-name" dir="ltr" style="font-family:ui-monospace,monospace">${esc(mm.value) || '(فارغ)'}</div>
              <div class="f-meta"><span>المطابقة ${fmtInt(i + 1)}</span><span>الموضع ${fmtInt(mm.index)}</span></div>
              ${groups}
            </div>
          </div>`));
      });
      outHost.appendChild(box);

      try {
        const rre = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
        repOut.value = source.replace(rre, rep.value);
      } catch (_) { repOut.value = ''; }
    }

    pat.addEventListener('input', run);
    txt.addEventListener('input', run);
    rep.addEventListener('input', run);
    $('#copy-rep').onclick = () => copyText(repOut.value);
    run();
  },
};
