/* اختيار الملفات والسحب والإفلات وقوائم الملفات القابلة للترتيب. */
import { el, esc, fmtBytes, icon } from './ui.js';

export function dropZone({ accept = '', multiple = false, title = 'اسحب الملفات هنا أو اضغط للاختيار', hint = '' }) {
  const root = el(`
    <label class="drop" tabindex="0">
      <span class="d-icon">${icon('upload', 26)}</span>
      <span class="d-title">${esc(title)}</span>
      ${hint ? `<span class="d-hint">${esc(hint)}</span>` : ''}
      <input type="file" ${accept ? `accept="${esc(accept)}"` : ''} ${multiple ? 'multiple' : ''}>
    </label>`);
  const input = root.querySelector('input');
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
  });
  ['dragenter', 'dragover'].forEach((ev) =>
    root.addEventListener(ev, (e) => { e.preventDefault(); root.classList.add('is-over'); })
  );
  ['dragleave', 'dragend'].forEach((ev) =>
    root.addEventListener(ev, () => root.classList.remove('is-over'))
  );
  root.addEventListener('drop', (e) => {
    e.preventDefault();
    root.classList.remove('is-over');
    if (e.dataTransfer && e.dataTransfer.files.length) {
      root.dispatchEvent(new CustomEvent('files', { detail: Array.from(e.dataTransfer.files) }));
    }
  });
  input.addEventListener('change', () => {
    if (input.files.length) root.dispatchEvent(new CustomEvent('files', { detail: Array.from(input.files) }));
    input.value = '';
  });
  return root;
}

/** قائمة ملفات: اسم، حجم، إعادة ترتيب، إزالة. */
export function createFileList({ reorder = true } = {}) {
  const root = el('<div class="file-list" style="display:none"></div>');
  let files = [];
  let onChange = () => {};

  function render() {
    root.innerHTML = '';
    root.style.display = files.length ? '' : 'none';
    files.forEach((f, i) => {
      const row = el(`
        <div class="frow">
          ${reorder ? `<span class="f-idx">${i + 1}</span>` : ''}
          <span class="f-ico">${icon('file', 17)}</span>
          <div class="f-main">
            <div class="f-name">${esc(f.name)}</div>
            <div class="f-meta"><span>${esc(fmtBytes(f.size))}</span>${f.meta ? `<span>${esc(f.meta)}</span>` : ''}</div>
          </div>
          <div class="f-actions">
            ${reorder ? `<button type="button" class="btn-icon" data-act="up" title="تقديم" aria-label="تقديم" ${i === 0 ? 'disabled' : ''}>${icon('chevronEnd', 15)}</button>
            <button type="button" class="btn-icon" data-act="down" title="تأخير" aria-label="تأخير" ${i === files.length - 1 ? 'disabled' : ''}>${icon('chevronStart', 15)}</button>` : ''}
            <button type="button" class="btn-icon danger" data-act="del" title="إزالة" aria-label="إزالة">${icon('x', 15)}</button>
          </div>
        </div>`);
      row.querySelector('[data-act="del"]').onclick = () => {
        files.splice(i, 1);
        render();
        onChange(files);
      };
      const up = row.querySelector('[data-act="up"]');
      const down = row.querySelector('[data-act="down"]');
      if (up) up.onclick = () => {
        [files[i - 1], files[i]] = [files[i], files[i - 1]];
        render();
        onChange(files);
      };
      if (down) down.onclick = () => {
        [files[i + 1], files[i]] = [files[i], files[i + 1]];
        render();
        onChange(files);
      };
      root.appendChild(row);
    });
  }

  return {
    root,
    set(next, fire = false) { files = next; render(); if (fire) onChange(files); },
    get files() { return files; },
    onChange(fn) { onChange = fn; },
  };
}

export function readArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('تعذّرت قراءة الملف: ' + file.name));
    r.readAsArrayBuffer(file);
  });
}

export function readText(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('تعذّرت قراءة الملف: ' + file.name));
    r.readAsText(file);
  });
}

/** التحقق من أن الملف PDF فعليًا (وليس مجرد امتداد الاسم). */
export async function looksLikePdf(file) {
  const buf = await readArrayBuffer(file.slice(0, 5));
  return new TextDecoder().decode(buf).startsWith('%PDF');
}

export function baseName(name) {
  return String(name).replace(/\.[^.]+$/, '') || 'ملف';
}
