// Check the actual Next production output. A cached shell alone can still
// require a function to resume rendering on every visit.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync('.next/' + file, 'utf8');
const routes = JSON.parse(read('routes-manifest.json'));
const rule = routes.rewrites.beforeFiles.find(r => r.source === '/shop');
assert.equal(rule?.destination, '/shop-default', 'Restore the plain shop rewrite');
assert.deepEqual(rule.missing.map(m => [m.type, m.key]).sort(),
  ['category', 'collection', 'color', 'page', 'search', 'sort', 'subcategory']
    .map(key => ['query', key]).concat([['header', 'rsc']]).sort(), 'Keep filtered requests on the query-aware route');
assert.ok(!rule.has?.length, 'Plain /shop must not require a special header or query');

for (const name of ['index', 'shop-default']) {
  const base = 'server/app/' + name;
  const meta = JSON.parse(read(base + '.meta'));
  assert.equal(meta.status, 200);
  assert.ok(!meta.postponed, name + ' requires request-time rendering');
  const html = read(base + '.html');
  assert.ok(html.includes('class="wf-product-card"'), name + ' missing prerendered products');
  console.log(name, Buffer.byteLength(html), 'bytes, complete prerender');
}

// Explicit preloads can render a dynamic catalogue even on an unrelated page.
for (const component of ['desktop-nav', 'categories/category-card', 'header-menu-button',
  'shop-menu-mega-content-no-images']) {
  const source = readFileSync('src/components/version-tsx/' + component + '.tsx', 'utf8');
  assert.doesNotMatch(source, /\.prefetch\s*\(|prefetch\s*=\s*\{\s*true\s*\}/,
    component + ' forces speculative requests');
}

// Even the default automatic Link prefetch can fan out across a grid.
for (const component of ['version-tsx/hero-banner', 'wireframe/wf-product-card',
  'wireframe/wf-collection-tiles', 'wireframe/wf-collections-grid', 'wireframe/wf-section-head']) {
  const source = readFileSync('src/components/' + component + '.tsx', 'utf8');
  for (const [link] of source.matchAll(/<Link\b[^>]*>/g)) {
    assert.match(link, /prefetch\s*=\s*\{\s*false\s*\}/, component + ' must disable automatic prefetch');
  }
}
