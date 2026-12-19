import { NextResponse } from 'next/server';
import { headers } from 'next/headers';

/**
 * Which country this request came from.
 *
 * Vercel puts it on every request, so there is no lookup to pay for and no
 * third party to ask. It lives in its own tiny route on purpose: reading a
 * header inside a page would make that page dynamic, and the catalogue pages
 * are cached precisely so a crawler cannot cost anything.
 *
 * Unknown is a fine answer — the storefront reads rupees when it does not
 * know, which is also what it does for India.
 *
 * No `dynamic` export: cacheComponents rejects one, and reading a header
 * already makes this dynamic without being told.
 */
export async function GET() {
  const head = await headers();
  const country =
    head.get('x-vercel-ip-country') ??
    head.get('cf-ipcountry') ??
    '';

  return NextResponse.json(
    { country: country.toUpperCase() },
    {
      // A visitor does not move between countries mid-session, and the
      // browser remembers the answer anyway. An hour keeps this off the
      // function for repeat visits without pinning anyone to a stale guess.
      headers: { 'Cache-Control': 'private, max-age=3600' },
    }
  );
}
