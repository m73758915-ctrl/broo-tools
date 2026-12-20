#!/usr/bin/env node
/* يبني فهرس الأدوات: data/<category>.json من ملفات tools/<category>/<tool-id>/meta.json
   شغّله بعد إضافة أي أداة:  npm run registry
   لا تُعدّل ملفات data/*.json يدويًا — تُولَّد من الميتا. */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const toolsDir = path.join(root, 'tools');
const dataDir = path.join(root, 'data');

const cats = JSON.parse(fs.readFileSync(path.join(dataDir, 'categories.json'), 'utf8'));
const ids = new Set();
const out = Object.fromEntries(cats.map((c) => [c.id, []]));
const problems = [];

for (const cat of cats) {
  const dir = path.join(toolsDir, cat.id);
  if (!fs.existsSync(dir)) continue;
  for (const entry of fs.readdirSync(dir)) {
    const folder = path.join(dir, entry);
    if (!fs.statSync(folder).isDirectory()) continue;
    const metaPath = path.join(folder, 'meta.json');
    if (!fs.existsSync(metaPath)) { problems.push(`ناقص meta.json في ${cat.id}/${entry}`); continue; }
    let meta;
    try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); }
    catch (e) { problems.push(`meta.json غير صالح في ${cat.id}/${entry}: ${e.message}`); continue; }

    if (meta.id !== entry) problems.push(`المعرّف «${meta.id}» لا يطابق اسم المجلد «${entry}»`);
    if (meta.category !== cat.id) problems.push(`القسم «${meta.category}» لا يطابق المجلد «${cat.id}»`);
    if (!meta.title || !meta.description) problems.push(`عنوان أو وصف ناقص في ${cat.id}/${entry}`);
    if (ids.has(meta.id)) problems.push(`معرّف مكرر: ${meta.id}`);
    ids.add(meta.id);

    const hasCode = fs.existsSync(path.join(folder, 'tool.js'));
    if (meta.ready !== false && !hasCode) problems.push(`الأداة ${meta.id} معلّمة جاهزة لكن tool.js غير موجود`);

    out[cat.id].push({
      id: meta.id,
      title: meta.title,
      description: meta.description,
      keywords: meta.keywords || [],
      icon: meta.icon || 'file',
      order: Number(meta.order || 999),
      ready: meta.ready !== false && hasCode,
      style: meta.style || null,
    });
  }
}

for (const cat of cats) {
  out[cat.id].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'ar'));
  fs.writeFileSync(path.join(dataDir, `${cat.id}.json`), JSON.stringify(out[cat.id], null, 2) + '\n', 'utf8');
  const ready = out[cat.id].filter((t) => t.ready).length;
  console.log(`data/${cat.id}.json — ${out[cat.id].length} أداة (${ready} جاهزة)`);
}

if (problems.length) {
  console.error('\nمشاكل:');
  problems.forEach((p) => console.error(' - ' + p));
  process.exit(1);
}
console.log('\nتم بناء الفهرس.');
