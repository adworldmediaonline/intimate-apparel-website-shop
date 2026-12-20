'use client';

import { ArrowLeft, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';

/**
 * The two buttons on the 404 page that need the browser.
 *
 * They are split out so not-found.tsx can be a server component and export
 * metadata: a client component cannot, and the 404 page was therefore being
 * served under the homepage's title, telling anyone who landed on a dead URL
 * — and anyone looking at it in Search Console — that it was the home page.
 */

export function GoBackButton({ className }: { className?: string }) {
  return (
    <Button
      variant="outline"
      size="lg"
      className={className}
      onClick={() => window.history.back()}
    >
      <ArrowLeft className="h-5 w-5 mr-2" />
      Go Back
    </Button>
  );
}

export function RefreshButton({ className }: { className?: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => window.location.reload()}
      className={className}
    >
      <RefreshCw className="h-4 w-4 mr-2" />
      Refresh Page
    </Button>
  );
}
