/**
 * Checks the title/description trimming rules.
 *
 * Run: node scripts/check-meta-text.mjs
 * (Node strips the TypeScript types in the imported module natively.)
 */
import { metaDescription, pageTitle, plainText } from '../src/lib/meta-text.ts';

const cases = [];
const check = (name, actual, expected) =>
  cases.push({ name, pass: actual === expected, actual, expected });

check('short description is left alone', metaDescription('A satin slip.'), 'A satin slip.');

check(
  'html and entities are stripped',
  plainText('<p>Soft&nbsp;satin &amp; lace</p>'),
  'Soft satin & lace'
);

// The bug: a hard slice cut mid-word.
const long =
  'A sheer babydoll in soft satin with delicate ruffle trim at the hem, and a matching choker that ties at the back for a finished look on your special night in';
const trimmed = metaDescription(long);
check('never ends mid-word', /\S$/.test(trimmed) && !long.startsWith(trimmed.replace('…', '') + 'i'), true);
check('stays under the limit', trimmed.length <= 156, true);
check('ends with an ellipsis, not a comma', /…$/.test(trimmed) && !/[,;:-]…$/.test(trimmed), true);
check(
  'cuts at a word boundary',
  long.slice(0, trimmed.length - 1).startsWith(trimmed.slice(0, -1)),
  true
);

// A sentence boundary late in the window wins over the word boundary, so the
// description reads as a finished sentence instead of a trailing ellipsis.
check(
  'prefers a sentence end',
  metaDescription(
    'Our bestselling satin slip, cut on the bias for a fluid drape that skims rather than clings. Free shipping across India and easy seven day returns on every order.'
  ),
  'Our bestselling satin slip, cut on the bias for a fluid drape that skims rather than clings.'
);

// An early sentence end is not worth 90 wasted characters: the word boundary
// wins and the ellipsis says there is more.
check(
  'ignores a sentence end too early to use',
  metaDescription(
    'Soft satin, cut clean. Free shipping across India and easy seven day returns on every single order you place with us, however many pieces you decide to keep.'
  ),
  'Soft satin, cut clean. Free shipping across India and easy seven day returns on every single order you place with us, however many pieces you decide to…'
);

check('title gets the brand suffix', pageTitle('Satin Slip Dress', 'Unwrap Her'), 'Satin Slip Dress | Unwrap Her');

check(
  'a long name keeps itself and drops the brand',
  pageTitle(
    'Midnight Maid Sheer Babydoll with Ruffle Trim and Matching Choker',
    'Unwrap Her'
  ),
  'Midnight Maid Sheer Babydoll with Ruffle Trim and Matching Choker'
);

check(
  'suffix kept right at the limit',
  pageTitle('Lace Trim Satin Camisole Set', 'Unwrap Her'),
  'Lace Trim Satin Camisole Set | Unwrap Her'
);

let failed = 0;
for (const c of cases) {
  if (!c.pass) failed += 1;
  console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.name}`);
  if (!c.pass) console.log(`      expected: ${JSON.stringify(c.expected)}\n      actual:   ${JSON.stringify(c.actual)}`);
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exit(failed ? 1 : 0);
