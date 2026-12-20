import { el, icon, esc, toast, fmtInt } from '/js/core/ui.js';

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast('تم النسخ.', 'ok'), () => toast('تعذّر النسخ.', 'err'));
  }
}

function ipToInt(ip) {
  const p = ip.split('.').map(Number);
  return p[0] * 16777216 + p[1] * 65536 + p[2] * 256 + p[3];
}

function intToIp(n) {
  n = ((n % 4294967296) + 4294967296) % 4294967296;
  return [Math.floor(n / 16777216), Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256].join('.');
}

const validIp = (ip) => /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(ip) && ip.split('.').every((o) => Number(o) <= 255 && String(Number(o)) === String(o).replace(/^0(?=\d)/, ''));

function networkKind(ip, prefix) {
  const o = ip.split('.').map(Number);
  if (o[0] === 10) return 'شبكة خاصة';
  if (o[0] === 172 && o[1] >= 16 && o[1] <= 31) return 'شبكة خاصة';
  if (o[0] === 192 && o[1] === 168) return 'شبكة خاصة';
  if (o[0] === 127) return 'حلقة محلية (localhost)';
  if (o[0] === 169 && o[1] === 254) return 'رابط محلي تلقائي';
  if (o[0] === 100 && o[1] >= 64 && o[1] <= 127) return 'شبكة مشغّل (CGNAT)';
  if (o[0] >= 224 && o[0] <= 239) return 'بث متعدّد (Multicast)';
  if (o[0] >= 240) return 'محجوزة للتجارب';
  if (o[0] === 0) return 'هذه الشبكة';
  if (o[0] === 192 && o[1] === 0 && o[2] === 2) return 'توثيق وأمثلة';
  if (o[0] === 198 && o[1] === 51 && o[2] === 100) return 'توثيق وأمثلة';
  if (o[0] === 203 && o[1] === 0 && o[2] === 113) return 'توثيق وأمثلة';
  if (prefix === 32) return 'عنوان مضيف واحد';
  return 'شبكة عامة';
}

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> العنوان</div>
        <div class="row-2">
          <div class="field">
            <label for="ip">عنوان IPv4 أو CIDR</label>
            <input type="text" id="ip" dir="ltr" value="192.168.1.10/24" spellcheck="false" style="font-family:ui-monospace,monospace">
            <span class="hint">مثال: 10.0.0.5/8 أو 172.16.4.20.</span>
          </div>
          <div class="field">
            <label for="prefix">البادئة (تُستخدم إن لم تكتب /)</label>
            <input type="number" id="prefix" min="0" max="32" value="24">
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="go">${icon('calc', 18)} احسب</button>
          <button class="btn btn-ghost" id="sample">مثال</button>
        </div>
        <div class="err-host"></div>
        <div id="result" style="margin-top:18px"></div>
        <div class="row-2" style="margin-top:8px">
          <div class="field">
            <label for="split">تقسيم إلى شبكات فرعية</label>
            <select id="split">
              <option value="0">بدون تقسيم</option>
              <option value="2">شبكتان</option>
              <option value="4">٤ شبكات</option>
              <option value="8">٨ شبكات</option>
              <option value="16">١٦ شبكة</option>
            </select>
          </div>
        </div>
        <div id="subnets"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const errHost = document.createElement('div');
    const result = $('#result'), subnets = $('#subnets');

    function calc() {
      $('.err-host') && $('.err-host').remove();
      result.replaceChildren();
      subnets.replaceChildren();
      let raw = $('#ip').value.trim().replace(/\s+/g, '');
      let prefix = Number($('#prefix').value);
      if (raw.includes('/')) {
        const parts = raw.split('/');
        raw = parts[0];
        prefix = Number(parts[1]);
      }
      if (!validIp(raw)) {
        errHost.className = 'err-host';
        errHost.replaceChildren(el('<div class="error">عنوان IPv4 غير صالح. استخدم صيغة مثل 192.168.1.10.</div>'));
        ws.querySelector('.panel').appendChild(errHost);
        return;
      }
      if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
        errHost.className = 'err-host';
        errHost.replaceChildren(el('<div class="error">البادئة يجب أن تكون رقمًا بين ٠ و٣٢.</div>'));
        ws.querySelector('.panel').appendChild(errHost);
        return;
      }
      const ipInt = ipToInt(raw);
      const size = Math.pow(2, 32 - prefix);
      const net = Math.floor(ipInt / size) * size;
      const bcast = net + size - 1;
      const maskInt = prefix === 0 ? 0 : 4294967296 - size;
      const first = prefix <= 30 ? net + 1 : net;
      const last = prefix <= 30 ? bcast - 1 : bcast;
      const hosts = prefix <= 30 ? size - 2 : prefix === 31 ? 2 : 1;
      const rows = [
        ['عنوان الشبكة', intToIp(net)],
        ['عنوان البث', intToIp(bcast)],
        ['القناع', intToIp(maskInt) + '  (/' + prefix + ')'],
        ['القناع العكسي', intToIp(4294967296 - 1 - maskInt)],
        ['أول مضيف', intToIp(first)],
        ['آخر مضيف', intToIp(last)],
        ['عدد العناوين', fmtInt(size)],
        ['عدد المضيفين', fmtInt(hosts)],
        ['النطاق', intToIp(net) + ' — ' + intToIp(bcast)],
        ['نوع الشبكة', networkKind(raw, prefix)],
        ['الاختصار', intToIp(net) + '/' + prefix],
      ];
      const grid = el('<div class="info-grid"></div>');
      rows.forEach(([k, v]) => {
        grid.appendChild(el(`
          <div class="info-card">
            <div class="dim" style="font-size:12.5px">${esc(k)}</div>
            <div dir="ltr" style="font-size:15.5px;font-weight:600;margin-top:4px;font-family:ui-monospace,monospace;word-break:break-all">${esc(v)}</div>
          </div>`));
      });
      result.appendChild(grid);

      const want = Number($('#split').value);
      if (want) {
        const bits = Math.log2(want);
        const newPrefix = prefix + bits;
        if (newPrefix > 32) {
          subnets.appendChild(el('<div class="notice">لا يمكن التقسيم: البادئة الجديدة تتجاوز ٣٢.</div>'));
          return;
        }
        const subSize = Math.pow(2, 32 - newPrefix);
        const box = el('<div class="panel" style="margin-top:16px"><div class="panel-title"><span class="step">٣</span> الشبكات الفرعية</div><div class="kv" id="sub-list" style="margin-top:10px;flex-direction:column;align-items:flex-start"></div></div>');
        const list = box.querySelector('#sub-list');
        for (let i = 0; i < want; i++) {
          const start = net + i * subSize;
          list.appendChild(el(`<span dir="ltr" style="font-family:ui-monospace,monospace;font-size:13px">${intToIp(start)}/${newPrefix} <span class="dim">(${intToIp(start)} — ${intToIp(start + subSize - 1)})</span></span>`));
        }
        subnets.appendChild(box);
      }
    }

    $('#go').onclick = calc;
    $('#split').onchange = calc;
    $('#sample').onclick = () => { $('#ip').value = '10.20.30.40/22'; $('#prefix').value = '24'; calc(); };
    $('#ip').addEventListener('input', calc);
    $('#prefix').addEventListener('input', calc);
    calc();
  },
};
