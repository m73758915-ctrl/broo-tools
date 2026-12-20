import { el, icon, esc, toast } from '/js/core/ui.js';

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast('تم النسخ.', 'ok'), () => toast('تعذّر النسخ.', 'err'));
  }
}

function parseUA(ua) {
  const s = String(ua || '');
  const out = { browser: 'غير معروف', version: '', engine: 'غير معروف', os: 'غير معروف', device: 'حاسوب', vendor: '', bot: false };

  if (/bot|crawler|spider|slurp|bingpreview|curl\/|wget\/|python-requests|axios\/|headlesschrome|facebookexternalhit|whatsapp/i.test(s)) out.bot = true;

  const pick = (re) => { const m = s.match(re); return m ? m[1] : ''; };

  if (/EdgA?\//.test(s)) { out.browser = 'Microsoft Edge'; out.version = pick(/EdgA?\/([\d.]+)/); out.engine = 'Blink'; }
  else if (/OPR\/|Opera/.test(s)) { out.browser = 'Opera'; out.version = pick(/OPR\/([\d.]+)/) || pick(/Version\/([\d.]+)/); out.engine = 'Blink'; }
  else if (/SamsungBrowser\//.test(s)) { out.browser = 'Samsung Internet'; out.version = pick(/SamsungBrowser\/([\d.]+)/); out.engine = 'Blink'; }
  else if (/Firefox\/|FxiOS/.test(s)) { out.browser = 'Firefox'; out.version = pick(/(?:Firefox|FxiOS)\/([\d.]+)/); out.engine = /FxiOS/.test(s) ? 'WebKit' : 'Gecko'; }
  else if (/CriOS\//.test(s)) { out.browser = 'Chrome (iOS)'; out.version = pick(/CriOS\/([\d.]+)/); out.engine = 'WebKit'; }
  else if (/Chrome\//.test(s)) { out.browser = 'Chrome'; out.version = pick(/Chrome\/([\d.]+)/); out.engine = 'Blink'; }
  else if (/Safari\//.test(s) && /Version\//.test(s)) { out.browser = 'Safari'; out.version = pick(/Version\/([\d.]+)/); out.engine = 'WebKit'; }
  else if (/MSIE |Trident\//.test(s)) { out.browser = 'Internet Explorer'; out.version = pick(/(?:MSIE |rv:)([\d.]+)/); out.engine = 'Trident'; }

  if (/Windows NT 10\.0/.test(s)) out.os = 'Windows 10 أو 11';
  else if (/Windows NT 6\.3/.test(s)) out.os = 'Windows 8.1';
  else if (/Windows NT 6\.1/.test(s)) out.os = 'Windows 7';
  else if (/Windows/.test(s)) out.os = 'Windows';
  else if (/Android[ /]?([\d.]+)?/.test(s)) out.os = 'أندرويد' + (pick(/Android[ /]([\d.]+)/) ? ' ' + pick(/Android[ /]([\d.]+)/) : '');
  else if (/iPhone|iPad|iPod/.test(s)) {
    const v = pick(/OS (\d+)[_.](\d+)/);
    out.os = 'iOS' + (v ? ' ' + v : '');
  } else if (/Mac OS X/.test(s)) out.os = 'ماك' + (pick(/Mac OS X (\d+[_.]\d+)/) ? ' ' + pick(/Mac OS X (\d+[_.]\d+)/).replace('_', '.') : '');
  else if (/CrOS/.test(s)) out.os = 'كروم بوك';
  else if (/Linux/.test(s)) out.os = 'لينكس';

  const tablet = /iPad|Tablet|PlayBook|Silk/i.test(s) || (/Android/.test(s) && !/Mobile/.test(s));
  const mobile = /Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(s);
  out.device = tablet ? 'جهاز لوحي' : mobile ? 'هاتف' : 'حاسوب';

  const vendors = [[/SM-[A-Z0-9]+|Samsung/i, 'سامسونج'], [/HUAWEI|HONOR/i, 'هواوي'], [/Xiaomi|Redmi|POCO/i, 'شاومي'],
    [/Pixel/i, 'جوجل'], [/iPhone/i, 'آبل'], [/iPad/i, 'آبل'], [/OnePlus/i, 'ون بلس'], [/OPPO/i, 'أوبو'], [/vivo/i, 'فيفو'], [/Realme/i, 'ريلمي']];
  for (const [re, name] of vendors) { if (re.test(s)) { out.vendor = name; break; } }

  return out;
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> نص التعريف</div>
        <div class="field">
          <textarea id="in" rows="4" spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace"></textarea>
          <span class="hint">يُحلَّل النص محليًا. زر «متصفحي» يعيد نص تعريف متصفحك الحالي.</span>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('search', 18)} تحليل</button>
          <button class="btn btn-ghost" id="mine">${icon('bolt', 17)} متصفحي</button>
          <button class="btn btn-ghost" id="sample">مثال</button>
        </div>
        <div class="err-host"></div>
        <div class="panel-title" style="margin-top:20px"><span class="step">٢</span> النتيجة</div>
        <div class="kv" id="summary" style="margin-top:10px"></div>
        <div id="cards" class="info-grid" style="margin-top:16px"></div>
        <div class="field" style="margin-top:16px">
          <label for="out">ملخص جاهز للنسخ</label>
          <textarea id="out" rows="4" readonly spellcheck="false" dir="auto"></textarea>
        </div>
        <div class="actions"><button class="btn btn-ghost" id="copy">${icon('layers', 17)} نسخ الملخص</button></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const input = $('#in'), cards = $('#cards'), summary = $('#summary'), out = $('#out');

    function render() {
      const ua = input.value.trim();
      cards.replaceChildren();
      summary.textContent = '';
      out.value = '';
      if (!ua) return;
      const r = parseUA(ua);
      summary.innerHTML = `<span>المتصفح: <b>${esc(r.browser)} ${esc(r.version)}</b></span>
        <span>النظام: <b>${esc(r.os)}</b></span><span>الجهاز: <b>${esc(r.device)}</b></span>
        ${r.bot ? '<span style="color:var(--gold)"><b>يبدو أنه روبوت أو أداة آلية</b></span>' : ''}`;
      const items = [
        ['المتصفح', r.browser], ['الإصدار', r.version || 'غير معروف'], ['المحرّك', r.engine],
        ['نظام التشغيل', r.os], ['نوع الجهاز', r.device], ['الشركة المصنّعة', r.vendor || 'غير معروفة'],
      ];
      items.forEach(([k, v]) => {
        cards.appendChild(el(`
          <div class="info-card">
            <div class="dim" style="font-size:12.5px">${esc(k)}</div>
            <div style="font-size:16px;font-weight:600;margin-top:4px">${esc(v)}</div>
          </div>`));
      });
      out.value = [
        'المتصفح: ' + r.browser + (r.version ? ' ' + r.version : ''),
        'المحرّك: ' + r.engine,
        'نظام التشغيل: ' + r.os,
        'نوع الجهاز: ' + r.device,
        r.vendor ? 'الشركة: ' + r.vendor : '',
        r.bot ? 'النوع: روبوت/أداة آلية' : '',
      ].filter(Boolean).join('\n');
    }

    $('#go').onclick = render;
    $('#mine').onclick = () => { input.value = navigator.userAgent; render(); };
    $('#sample').onclick = () => {
      input.value = 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36';
      render();
    };
    $('#copy').onclick = () => copyText(out.value);
    input.addEventListener('input', render);
    input.value = navigator.userAgent;
    render();
  },
};
