'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  currencyForCountry,
  priceFromInr,
  type CurrencyRates,
  type SupportedCurrency,
} from '@/lib/currency';

/**
 * Which currency this visitor reads prices in.
 *
 * Resolved in the browser, not on the server, and deliberately: a page that
 * reads a request header is a page that cannot be cached, and the catalogue
 * is cached so that a crawler walking it costs nothing. The HTML therefore
 * ships rupees and the price settles a moment later — on a repeat visit the
 * choice is already in localStorage and there is nothing to settle.
 *
 * A choice the shopper made themselves always wins, and is never overwritten
 * by where they happen to be.
 */

const STORAGE_KEY = 'unwrapher.currency';
const RATES_KEY = 'unwrapher.currency.rates';

type CurrencyState = {
  currency: SupportedCurrency;
  rates: CurrencyRates;
  /** Percent added to the shown price so it matches what a card will bill. */
  marginPercent: number;
  /** True once the real currency is known, so a price can avoid flickering. */
  ready: boolean;
  /** Offered currencies, rupees first. Just rupees when none are configured. */
  available: SupportedCurrency[];
  setCurrency: (currency: SupportedCurrency) => void;
  /** Rupees in, the shopper's price out. */
  format: (amountInr: number) => string;
};

const CurrencyContext = createContext<CurrencyState | null>(null);

const readStored = (): SupportedCurrency | null => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 'INR' || stored === 'EUR' || stored === 'GBP' || stored === 'USD'
      ? stored
      : null;
  } catch {
    return null;
  }
};

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<SupportedCurrency>('INR');
  const [rates, setRates] = useState<CurrencyRates>({});
  const [marginPercent, setMarginPercent] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const api = process.env.NEXT_PUBLIC_API_BASE_URL;

    /** Last session's rates, so a repeat visit prices immediately. */
    try {
      const cached = window.localStorage.getItem(RATES_KEY);
      if (cached) setRates(JSON.parse(cached) as CurrencyRates);
    } catch {
      // Storage can be unavailable or hold nonsense; the fetch below is the
      // real source either way.
    }

    const settle = async () => {
      let enabled = false;
      let liveRates: CurrencyRates = {};
      let liveMargin = 0;

      if (api) {
        try {
          const response = await fetch(`${api}/api/store/settings/currency`);
          if (response.ok) {
            const data = await response.json();
            enabled = Boolean(data?.enabled);
            liveRates = (data?.rates ?? {}) as CurrencyRates;
            liveMargin = Number(data?.marginPercent) || 0;
          }
        } catch {
          // Unreachable settings mean rupees, which is what the page already
          // shows. Nothing to recover from.
        }
      }

      if (cancelled) return;
      setRates(liveRates);
      setMarginPercent(liveMargin);
      try {
        window.localStorage.setItem(RATES_KEY, JSON.stringify(liveRates));
      } catch {
        // A visitor with storage off simply fetches again next time.
      }

      // Switched off at the shop: everybody reads rupees, whatever they chose
      // before and wherever they are.
      if (!enabled) {
        if (!cancelled) {
          setCurrencyState('INR');
          setReady(true);
        }
        return;
      }

      const chosen = readStored();
      if (chosen) {
        if (!cancelled) {
          setCurrencyState(chosen);
          setReady(true);
        }
        return;
      }

      try {
        const geo = await fetch('/api/geo');
        const { country } = geo.ok ? await geo.json() : { country: '' };
        if (!cancelled) setCurrencyState(currencyForCountry(country));
      } catch {
        if (!cancelled) setCurrencyState('INR');
      } finally {
        if (!cancelled) setReady(true);
      }
    };

    settle();
    return () => {
      cancelled = true;
    };
  }, []);

  const setCurrency = useCallback((next: SupportedCurrency) => {
    setCurrencyState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The choice holds for this page at least.
    }
  }, []);

  const value = useMemo<CurrencyState>(() => {
    const available: SupportedCurrency[] = [
      'INR',
      ...(['EUR', 'GBP', 'USD'] as const).filter(code => Number(rates[code]) > 0),
    ];
    return {
      currency,
      rates,
      ready,
      available,
      setCurrency,
      marginPercent,
      format: (amountInr: number) =>
        priceFromInr(amountInr, currency, rates, marginPercent),
    };
  }, [currency, rates, marginPercent, ready, setCurrency]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

/**
 * Prices, in whatever the shopper reads.
 *
 * Safe outside the provider: it answers rupees, which is what the server
 * rendered anyway, so a component can use it without caring where it sits.
 */
export function useCurrency(): CurrencyState {
  return (
    useContext(CurrencyContext) ?? {
      currency: 'INR',
      rates: {},
      marginPercent: 0,
      ready: true,
      available: ['INR'],
      setCurrency: () => {},
      format: (amountInr: number) => priceFromInr(amountInr, 'INR', {}),
    }
  );
}
