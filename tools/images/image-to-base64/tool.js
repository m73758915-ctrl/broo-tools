import { el, icon, fmtBytes, downloadBlob, toast, errorBox } from '/js/core/ui.js';
import { dropZone, baseName } from '/js/core/files.js';
import { humanError } from '/js/core/libs.js';

/** يضيف كل العناصر الجذرية من نص HTML إلى الحاوية (el() يعيد العنصر الأول فقط). */
function addAll(host, html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  host.append(...t.content.children);
}


const ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.svg,image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
const EXTS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/bmp': 'bmp' };

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('تعذّرت قراءة الملف.'));
    r.readAsDataURL(file);
  });
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (_) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    ta.remove();
    return ok;
  }
}

export default {
  mount(ws) {
    addAll(ws, `
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> اختر الاتجاه</div>
        <div class="seg" id="mode">
          <button data-mode="enc" class="is-active">صورة ← Base64</button>
          <button data-mode="dec">Base64 ← صورة</button>
        </div>
      </section>

      <section class="panel mode-enc">
        <div class="panel-title"><span class="step">٢</span> اختر صورة</div>
        <div class="drop-host"></div>
        <div class="out-host"></div>
      </section>

      <section class="panel mode-dec" hidden>
        <div class="panel-title"><span class="step">٢</span> الصق النص</div>
        <div class="field">
          <label for="txt">نص Base64 أو data URI كامل</label>
          <textarea id="txt" rows="7" placeholder="data:image/png;base64,iVBORw0KGgo..." style="font-family:ui-monospace,Menlo,monospace;font-size:12.5px;direction:ltr;text-align:left"></textarea>
          <div class="hint">يقبل النص مع بادئة data:image/… أو النص المجرّد فقط.</div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" id="dec-go">${icon('image', 18)} استخراج الصورة</button>
          <button class="btn btn-ghost" id="dec-clear">مسح</button>
        </div>
        <div class="out-host" id="dec-out"></div>
      </section>`);

    const encPanel = ws.querySelector('.mode-enc');
    const decPanel = ws.querySelector('.mode-dec');
    const outHost = ws.querySelector('.out-host');
    const decOut = ws.querySelector('#dec-out');
    const txt = ws.querySelector('#txt');
    let mode = 'enc';
    let lastUrl = null;

    ws.querySelectorAll('#mode button').forEach((b) => {
      b.onclick = () => {
        ws.querySelectorAll('#mode button').forEach((x) => x.classList.remove('is-active'));
        b.classList.add('is-active');
        mode = b.dataset.mode;
        encPanel.hidden = mode !== 'enc';
        decPanel.hidden = mode !== 'dec';
      };
    });

    const drop = dropZone({ accept: ACCEPT, title: 'اسحب صورة هنا أو اضغط للاختيار', hint: 'PNG، JPG، WebP، GIF، SVG' });
    ws.querySelector('.drop-host').appendChild(drop);

    drop.addEventListener('files', async (e) => {
      const f = e.detail[0];
      if (!f) return;
      try {
        outHost.replaceChildren();
        const dataUrl = await readAsDataURL(f);
        const type = dataUrl.slice(5, dataUrl.indexOf(';'));
        const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
        const bytes = Math.ceil((b64.length * 3) / 4);
        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(f);

        const box = el(`
          <div class="result" style="margin-top:18px">
            <div class="r-head">${icon('check', 17)} النص جاهز</div>
            <div class="r-stats">
              <span>الصيغة: <b>${(EXTS[type] || 'صورة').toUpperCase()}</b></span>
              <span>حجم الملف: <b>${fmtBytes(f.size)}</b></span>
              <span>حجم النص: <b>${fmtBytes(bytes)}</b></span>
            </div>
            <div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">
              <img src="${lastUrl}" alt="معاينة" style="width:96px;height:96px;object-fit:contain;background:rgba(255,255,255,.06);border-radius:10px;padding:4px">
              <div style="flex:1 1 260px;min-width:0">
                <textarea readonly rows="5" class="b64-out" style="font-family:ui-monospace,Menlo,monospace;font-size:12px;direction:ltr;text-align:left;width:100%"></textarea>
              </div>
            </div>
            <div class="r-actions">
              <button class="btn btn-primary" data-act="copy">${icon('check', 17)} نسخ النص</button>
              <button class="btn btn-ghost" data-act="txt">${icon('download', 17)} تنزيل ملف نصي</button>
            </div>
          </div>`);
        box.querySelector('.b64-out').value = dataUrl;
        box.querySelector('[data-act="copy"]').onclick = async () => {
          const ok = await copyText(dataUrl);
          toast(ok ? 'تم نسخ النص.' : 'تعذّر النسخ — حدّد النص وانسخه يدويًا.', ok ? 'ok' : 'err');
        };
        box.querySelector('[data-act="txt"]').onclick = () => {
          downloadBlob(new Blob([dataUrl], { type: 'text/plain;charset=utf-8' }), `${baseName(f.name)}-base64.txt`);
        };
        outHost.appendChild(box);
        toast('تم الترميز.', 'ok');
      } catch (err) {
        outHost.replaceChildren(errorBox(humanError(err)));
      }
    });

    ws.querySelector('#dec-clear').onclick = () => {
      txt.value = '';
      decOut.replaceChildren();
    };

    ws.querySelector('#dec-go').onclick = async () => {
      decOut.replaceChildren();
      try {
        let s = txt.value.trim().replace(/\s+/g, '');
        if (!s) throw new Error('الصق نص Base64 أولًا.');
        let mime = 'image/png';
        if (/^data:/i.test(s)) {
          const m = s.match(/^data:([^;,]+)?(;base64)?,(.*)$/i);
          if (!m) throw new Error('صيغة data URI غير مفهومة.');
          mime = m[1] || 'image/png';
          s = m[3];
        }
        if (!/^[A-Za-z0-9+/=\-_]+$/.test(s)) throw new Error('النص يحتوي رموزًا ليست من Base64. تأكد من نسخه كاملًا.');
        s = s.replace(/-/g, '+').replace(/_/g, '/');
        while (s.length % 4) s += '=';
        const bin = atob(s);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const blob = new Blob([bytes], { type: mime });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('النص لا يمثّل صورة صالحة.')); img.src = url; });
        const ext = EXTS[mime] || 'png';
        const box = el(`
          <div class="result" style="margin-top:18px">
            <div class="r-head">${icon('check', 17)} الصورة جاهزة</div>
            <div class="r-stats">
              <span>الصيغة: <b>${ext.toUpperCase()}</b></span>
              <span>المقاس: <b>${img.naturalWidth}×${img.naturalHeight}</b></span>
              <span>الحجم: <b>${fmtBytes(blob.size)}</b></span>
            </div>
            <img src="${url}" alt="الصورة الناتجة" style="max-width:100%;max-height:320px;object-fit:contain;border-radius:10px;background:rgba(255,255,255,.06);padding:6px">
            <div class="r-actions"><button class="btn btn-primary" data-act="dl">${icon('download', 18)} تنزيل الصورة</button></div>
          </div>`);
        box.querySelector('[data-act="dl"]').onclick = () => downloadBlob(blob, `صورة-من-base64.${ext}`);
        decOut.appendChild(box);
        toast('تم استخراج الصورة.', 'ok');
      } catch (err) {
        decOut.appendChild(errorBox(humanError(err)));
      }
    };
  },
};
