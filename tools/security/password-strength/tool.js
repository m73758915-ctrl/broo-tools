import { el, icon, esc } from '/js/core/ui.js';

const COMMON = ['password', 'passw0rd', '123456', '12345678', '123456789', 'qwerty', 'azerty', 'abc123', 'iloveyou',
  'admin', 'welcome', 'letmein', 'monkey', 'dragon', 'football', 'master', 'sunshine', 'princess', 'login', 'hello',
  'changeme', 'default', 'test', 'guest', 'root', 'secret', 'الله', 'محمد', 'احمد', '1234567890', '111111', '000000'];

const SEQUENCES = ['abcdefghijklmnopqrstuvwxyz', '0123456789', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

function charsetSize(pw) {
  let size = 0;
  if (/[a-z]/.test(pw)) size += 26;
  if (/[A-Z]/.test(pw)) size += 26;
  if (/[0-9]/.test(pw)) size += 10;
  if (/[^A-Za-z0-9]/.test(pw)) size += 33;
  return size;
}

function hasSequence(pw) {
  const low = pw.toLowerCase();
  for (const seq of SEQUENCES) {
    for (let i = 0; i <= seq.length - 4; i++) {
      const chunk = seq.slice(i, i + 4);
      if (low.includes(chunk) || low.includes(chunk.split('').reverse().join(''))) return true;
    }
  }
  return false;
}

function repeats(pw) {
  if (/(.)\1{2,}/.test(pw)) return true;
  return /^(.{1,3})\1+$/.test(pw);
}

function analyze(pw) {
  const len = Array.from(pw).length;
  const size = charsetSize(pw);
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  let entropy = len > 0 ? len * Math.log2(Math.max(size, 2)) : 0;
  const notes = [];
  let penalty = 0;

  const low = pw.toLowerCase();
  if (COMMON.some((c) => low === c || (len >= 4 && low.includes(c)))) { penalty += Math.min(28, entropy * 0.45); notes.push('تحتوي كلمة شائعة معروفة في قوائم كلمات المرور المسرّبة.'); }
  if (hasSequence(pw)) { penalty += 12; notes.push('تحتوي تسلسلًا متوقعًا مثل abc أو 1234 أو qwerty.'); }
  if (repeats(pw)) { penalty += 14; notes.push('تحتوي تكرارًا لنفس الحرف أو نمطًا مكرّرًا.'); }
  if (/^(19|20)\d{2}$/.test(pw)) { penalty += 18; notes.push('سنة فقط — سهلة التخمين.'); }
  if (/^\d+$/.test(pw)) { penalty += 10; notes.push('أرقام فقط بلا حروف أو رموز.'); }
  if (len < 8) { notes.push('أقل من ٨ أحرف.'); }
  if (classes < 3) { notes.push('تنويع قليل: استخدم حروفًا كبيرة وصغيرة وأرقامًا ورموزًا.'); }

  const score = Math.max(0, Math.min(100, Math.round(((entropy - penalty) / 90) * 100)));
  const label = score >= 85 ? 'قوية جدًا' : score >= 65 ? 'قوية' : score >= 45 ? 'متوسطة' : score >= 25 ? 'ضعيفة' : 'ضعيفة جدًا';
  const color = score >= 85 ? '#a8e05f' : score >= 65 ? '#35e6c4' : score >= 45 ? '#e9c98b' : '#ff9f7a';
  const perSecond = 1e10;
  const guesses = Math.pow(2, Math.max(0, entropy - penalty));
  const seconds = guesses / perSecond;

  return { len, entropy: Math.max(0, entropy - penalty), rawEntropy: entropy, score, label, color, seconds, notes, classes, size };
}

function humanTime(sec) {
  if (sec < 1) return 'أقل من ثانية';
  if (sec < 60) return Math.round(sec) + ' ثانية';
  if (sec < 3600) return Math.round(sec / 60) + ' دقيقة';
  if (sec < 86400) return Math.round(sec / 3600) + ' ساعة';
  if (sec < 2592000) return Math.round(sec / 86400) + ' يوم';
  if (sec < 31536000) return Math.round(sec / 2592000) + ' شهر';
  const years = sec / 31536000;
  if (years < 1e3) return Math.round(years) + ' سنة';
  if (years < 1e6) return Math.round(years / 1e3) + ' ألف سنة';
  if (years < 1e9) return Math.round(years / 1e6) + ' مليون سنة';
  return 'مليارات السنين';
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اكتب كلمة المرور</div>
        <div class="field">
          <label for="pw">كلمة المرور</label>
          <div style="display:flex;gap:10px">
            <input type="password" id="pw" dir="ltr" spellcheck="false" autocomplete="off" placeholder="اكتبها هنا…" style="font-family:ui-monospace,monospace">
            <button class="btn btn-ghost" id="show" type="button" style="white-space:nowrap">إظهار</button>
          </div>
          <span class="hint">الفحص يجري داخل المتصفح فقط. لا تُرسل الكلمة ولا تُحفظ في أي مكان.</span>
        </div>
        <div class="kv" id="meta" style="margin-top:4px"></div>
        <div id="meter" style="margin-top:16px">
          <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--muted);margin-bottom:8px">
            <span>القوة: <b id="label" style="color:var(--text)">—</b></span>
            <span id="pct" class="dim"></span>
          </div>
          <div class="bar"><i id="fill" style="width:0%"></i></div>
        </div>
        <div class="kv" id="crack" style="margin-top:16px"></div>
        <div id="notes" style="margin-top:14px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#pw'), fill = $('#fill'), label = $('#label'), pct = $('#pct');
    const meta = $('#meta'), crack = $('#crack'), notes = $('#notes');

    function run() {
      const pw = input.value;
      if (!pw) {
        fill.style.width = '0%';
        fill.style.background = 'var(--grad)';
        label.textContent = '—';
        pct.textContent = '';
        meta.textContent = '';
        crack.textContent = '';
        notes.replaceChildren();
        return;
      }
      const a = analyze(pw);
      fill.style.width = a.score + '%';
      fill.style.background = a.color;
      label.textContent = a.label;
      label.style.color = a.color;
      pct.textContent = a.score + ' / 100';
      meta.innerHTML = `<span>الطول: <b>${a.len}</b></span><span>تنوّع المحارف: <b>${a.classes}</b></span>
        <span>حجم الأبجدية: <b>${a.size}</b></span><span>العشوائية التقديرية: <b>${Math.round(a.entropy)}</b> بت</span>`;
      crack.innerHTML = `<span>وقت التخمين التقديري (١٠ مليار محاولة في الثانية): <b>${esc(humanTime(a.seconds))}</b></span>`;
      notes.replaceChildren();
      if (a.notes.length) {
        const box = el('<div class="notice"></div>');
        box.innerHTML = '<b>ملاحظات:</b><ul style="margin:8px 0 0;padding-inline-start:20px">' +
          a.notes.map((n) => `<li>${esc(n)}</li>`).join('') + '</ul>';
        notes.appendChild(box);
      } else {
        notes.appendChild(el('<div class="notice">لا ملاحظات: لا أنماط شائعة، والطول والتنويع جيدان.</div>'));
      }
    }

    $('#show').onclick = () => {
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      $('#show').textContent = hidden ? 'إخفاء' : 'إظهار';
    };
    input.addEventListener('input', run);
    run();
  },
};
