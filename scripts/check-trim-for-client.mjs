import assert from 'node:assert/strict';
import { trimImageMeta, trimReviewsForClient } from '../src/lib/trim-for-client.ts';

const meta = (n) => ({ url: `https://x/${n}.webp`, fileName: `${n}.webp`, title: n, altText: n, link: `https://x/${n}.webp` });

// link goes, everything the UI reads stays — at any depth.
const product = {
  title: 'P', _id: 'a',
  imageWithMeta: meta('main'),
  productConfigurations: [
    { title: 'Colour', options: [
      { name: 'Black', quantity: 3, image: 'https://x/b.webp', images: ['https://x/b.webp'],
        imageWithMeta: meta('b'), imageURLsWithMeta: [meta('b1'), meta('b2')] },
    ] },
  ],
};
const t = trimImageMeta(product);
const json = JSON.stringify(t);
assert.ok(!json.includes('"link"'), 'link must be gone');
assert.equal(t.productConfigurations[0].options[0].imageWithMeta.altText, 'b');
assert.equal(t.productConfigurations[0].options[0].imageURLsWithMeta.length, 2);
assert.equal(t.productConfigurations[0].options[0].images[0], 'https://x/b.webp', 'plain url arrays untouched');
assert.equal(t.productConfigurations[0].options[0].quantity, 3, 'non-image fields untouched');
assert.equal(t.title, 'P');
assert.ok(JSON.stringify(product).includes('"link"'), 'the original is not mutated');

// reviews: the eight fields, and only the user's name
const trimmed = trimReviewsForClient([
  { _id: 'r1', rating: 5, comment: 'Nice', createdAt: '2026-01-01', verifiedPurchase: true,
    productId: 'p1', updatedAt: 'x', __v: 0,
    userId: { name: 'Asha', email: 'asha@example.com', addresses: [1,2,3] } },
  'not an object',
]);
assert.equal(trimmed.length, 1, 'non-objects dropped');
const r = trimmed[0];
assert.equal(r.rating, 5);
assert.equal(r.userId.name, 'Asha');
const rj = JSON.stringify(r);
for (const gone of ['productId', 'updatedAt', '__v', 'email', 'addresses']) {
  assert.ok(!rj.includes(gone), `${gone} must not reach the browser`);
}
console.log('trim-for-client: link dropped, review fields projected — all checks pass');

// The buy box gets the product without its reviews — it never reads them,
// and a populated product carries every one.
{
  const { trimProductForClient } = await import('../src/lib/trim-for-client.ts');
  const p = trimProductForClient({
    _id: 'p1', sku: 'UWH-001', title: 'P', quantity: 4,
    finalPriceDiscount: 999, productConfigurations: [],
    reviews: Array.from({ length: 84 }, (_, i) => ({ _id: 'r' + i, comment: 'x'.repeat(80) })),
    __v: 0, updatedAt: '2026-01-01',
  });
  assert.equal(p.reviews, undefined, '84 reviews must not ride along');
  assert.equal(p.__v, undefined);
  assert.equal(p.updatedAt, undefined);
  assert.equal(p.sku, 'UWH-001', 'what the buy box reads stays');
  assert.equal(p.quantity, 4);
  assert.equal(p.finalPriceDiscount, 999);
  assert.ok(Array.isArray(p.productConfigurations));
  console.log('trim-for-client: buy box product carries no reviews — all checks pass');
}
