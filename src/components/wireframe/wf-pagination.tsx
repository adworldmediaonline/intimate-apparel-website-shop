import Link from 'next/link';

export function WfPagination({
  page = 1,
  pages = 1,
  nofollow = false,
  hrefFor = (p: number) => `?page=${p}`,
}: {
  page?: number;
  pages?: number;
  nofollow?: boolean;
  hrefFor?: (p: number) => string;
}) {
  if (pages <= 1) return null;
  const nums = Array.from({ length: Math.min(pages, 6) }, (_, i) => i + 1);

  const rel = nofollow ? 'nofollow' : undefined;

  return (
    <nav className="wf-pagination" aria-label="Pagination">
      {page > 1 && <Link href={hrefFor(page - 1)} prefetch={false} rel={rel}>‹</Link>}
      {nums.map(n =>
        n === page ? (
          <span className="on" key={n} aria-current="page">
            {n}
          </span>
        ) : (
          <Link href={hrefFor(n)} prefetch={false} rel={rel} key={n}>
            {n}
          </Link>
        )
      )}
      {page < pages && <Link href={hrefFor(page + 1)} prefetch={false} rel={rel}>›</Link>}
    </nav>
  );
}

export default WfPagination;
