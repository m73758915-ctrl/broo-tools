/* فهرس الأدوات: يُقرأ من data/categories.json و data/<category>.json
   (تُولَّد آليًا من tools/<category>/<tool-id>/meta.json عبر: npm run registry). */

let cache = null;

async function getJson(url, fallback) {
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) return fallback;
    return await r.json();
  } catch (_) {
    return fallback;
  }
}

export function loadRegistry() {
  if (cache) return cache;
  cache = (async () => {
    const categories = await getJson('/data/categories.json', []);
    const lists = await Promise.all(categories.map((c) => getJson(`/data/${c.id}.json`, [])));
    const tools = [];
    categories.forEach((c, i) => {
      (lists[i] || []).forEach((t) => {
        tools.push({ ...t, category: c.id, path: `/tools/${c.id}/${t.id}/tool.js` });
      });
    });
    return { categories, tools };
  })();
  return cache;
}

export async function findTool(id) {
  const { tools } = await loadRegistry();
  return tools.find((t) => t.id === id) || null;
}

export async function toolsOf(catId) {
  const { tools } = await loadRegistry();
  return tools.filter((t) => t.category === catId);
}
