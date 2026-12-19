/** Accept existing Indian mobile formats and international numbers with a country code. */
export function isCheckoutPhoneValid(value) {
  const phone = String(value || '').trim().replace(/[\s().-]/g, '');
  return /^(?:\+?91|0)?[6-9]\d{9}$/.test(phone) ||
    /^\+[1-9]\d{9,14}$/.test(phone);
}
