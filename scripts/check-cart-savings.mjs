/**
 * The saved figure has to add up.
 *
 *   node scripts/check-cart-savings.mjs
 *
 * Mirrors src/lib/cart-savings.ts. The bug this guards against is a banner
 * that reports one discount while three are applied.
 */
const money = value => {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
};

const cartSavings = (summary, bogoDiscount = 0) => {
  const productLevel = money(summary?.productLevelSavings);
  const amount = productLevel + money(summary?.discountAmount) + money(bogoDiscount);
  const listSubtotal = money(summary?.subtotal) + productLevel;
  if (listSubtotal <= 0 || amount <= 0) return { amount: 0, percent: 0 };
  return {
    amount: Math.round(amount * 100) / 100,
    percent: Math.min(100, Math.round((amount / listSubtotal) * 100)),
  };
};

const cases = [
  {
    name: 'product discount only: the old 39% still reads 39%',
    summary: { subtotal: 1000, productLevelSavings: 639, discountAmount: 0 },
    bogo: 0,
    expect: { amount: 639, percent: 39 },
  },
  {
    name: 'product discount + coupon + free item, all counted',
    // 1,639 list, 1,000 charged for goods, 100 coupon, 499 free unit.
    summary: { subtotal: 1000, productLevelSavings: 639, discountAmount: 100 },
    bogo: 499,
    expect: { amount: 1238, percent: 76 },
  },
  {
    name: 'coupon alone',
    summary: { subtotal: 1000, productLevelSavings: 0, discountAmount: 100 },
    bogo: 0,
    expect: { amount: 100, percent: 10 },
  },
  {
    name: 'nothing saved',
    summary: { subtotal: 1000, productLevelSavings: 0, discountAmount: 0 },
    bogo: 0,
    expect: { amount: 0, percent: 0 },
  },
  {
    name: 'empty cart cannot divide by zero',
    summary: { subtotal: 0, productLevelSavings: 0, discountAmount: 0 },
    bogo: 0,
    expect: { amount: 0, percent: 0 },
  },
  {
    name: 'a fully discounted basket is capped at 100%',
    summary: { subtotal: 500, productLevelSavings: 0, discountAmount: 500 },
    bogo: 500,
    expect: { amount: 1000, percent: 100 },
  },
  {
    name: 'junk values are ignored, not added',
    summary: { subtotal: 1000, productLevelSavings: NaN, discountAmount: -50 },
    bogo: undefined,
    expect: { amount: 0, percent: 0 },
  },
];

let failed = 0;
for (const testCase of cases) {
  const got = cartSavings(testCase.summary, testCase.bogo);
  const ok =
    got.amount === testCase.expect.amount && got.percent === testCase.expect.percent;
  if (!ok) failed += 1;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${testCase.name}\n     got ${JSON.stringify(got)} want ${JSON.stringify(testCase.expect)}`
  );
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exit(failed ? 1 : 0);
