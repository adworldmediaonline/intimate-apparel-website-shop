// Run against a local production build, e.g. node scripts/smoke-shop-http.mjs 3020
import assert from 'node:assert/strict';

const port = Number(process.argv[2]);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535, 'Provide the local next start port');

async function readShop(query = '') {
  const response = await fetch(`http://127.0.0.1:${port}/shop${query}`, {
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, 200);
  const html = await response.text();
  const cache = response.headers.get('x-nextjs-cache');
  const products = [...new Set(Array.from(html.matchAll(/href="(\/product\/[^"]+)"/g), m => m[1]))];
  assert.ok(products.length, 'No product links on /shop' + query);
  console.log('/shop' + query, cache ?? 'dynamic', Buffer.byteLength(html), 'bytes', products.length, 'products');
  return { cache, products };
}

const first = await readShop();
for (const query of ['', '?utm_source=test']) {
  const repeat = await readShop(query);
  assert.equal(repeat.cache, 'HIT', 'Plain and tracking-only requests must hit the cache');
  assert.deepEqual(repeat.products, first.products);
}

const second = await readShop('?page=2');
assert.notDeepEqual(second.products, first.products, 'Pagination returned the default catalogue');
