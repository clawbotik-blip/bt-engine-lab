"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  CART_STORAGE_KEY,
  LEGACY_CART_STORAGE_KEYS,
  cartCount,
  cartHasFreight,
  cartReducer,
  cartShipping,
  cartSubtotal,
  parseStoredCart,
  type CartAction,
  type CartLine,
} from "@/lib/cart";

/* ── Browser-side cart store ───────────────────────────────────────────────
   The cart lives in localStorage and is read through useSyncExternalStore, so
   the server render and first client render agree (empty cart) and the saved
   cart appears right after hydration without a state-setting effect. */

const EMPTY: CartLine[] = [];
let cached: CartLine[] | null = null;
const listeners = new Set<() => void>();

function readStorage(): CartLine[] {
  try {
    for (const key of LEGACY_CART_STORAGE_KEYS) window.localStorage.removeItem(key);
    return parseStoredCart(window.localStorage.getItem(CART_STORAGE_KEY));
  } catch {
    return []; // storage blocked (private mode, disabled cookies)
  }
}

function getLines(): CartLine[] {
  if (cached === null) cached = readStorage();
  return cached;
}

function dispatch(action: CartAction): void {
  cached = cartReducer(getLines(), action);
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cached));
  } catch {
    // The cart still works for this page view; it just will not persist.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  // Keep tabs in step when the cart changes in another one.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== CART_STORAGE_KEY) return;
    cached = readStorage();
    notify();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

const getServerLines = () => EMPTY;

/* ── Context ──────────────────────────────────────────────────────────────── */

interface CartContextValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  hasFreight: boolean;
  /** Shipping charged at checkout, in cents. Not meaningful when the cart has freight. */
  shipping: number;
  isOpen: boolean;
  open: () => void;
  close: () => void;
  add: (sku: string, quantity?: number) => void;
  setQuantity: (sku: string, quantity: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
  /** Whether the store currently lets a buyer pay one order with two cards. */
  splitEnabled: boolean;
  /**
   * Sends the cart to the server and redirects to Stripe Checkout. With
   * `split`, the order is paid with two cards and this starts the first.
   */
  checkout: (split?: { firstCardCents: number }) => Promise<void>;
  error: string | null;
  pending: boolean;
}

const CartContext = createContext<CartContextValue | null>(null);

const GENERIC_CHECKOUT_ERROR = "We couldn't start checkout. Please try again, or request a quote.";

interface CartProviderProps {
  children: React.ReactNode;
  /** The store's flat parcel rate in cents, read on the server. */
  parcelShippingCents: number;
  /** Whether paying with two cards is switched on, read on the server. */
  splitEnabled: boolean;
}

export function CartProvider({ children, parcelShippingCents, splitEnabled }: CartProviderProps) {
  const lines = useSyncExternalStore(subscribe, getLines, getServerLines);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Coming back from Stripe with the browser's Back button can restore this
  // page from the back/forward cache exactly as it was left: mid-checkout.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const change = useCallback((action: CartAction) => {
    setError(null);
    dispatch(action);
  }, []);

  const add = useCallback((sku: string, quantity?: number) => change({ type: "add", sku, quantity }), [change]);
  const setQuantity = useCallback(
    (sku: string, quantity: number) => change({ type: "setQuantity", sku, quantity }),
    [change],
  );
  const remove = useCallback((sku: string) => change({ type: "remove", sku }), [change]);
  const clear = useCallback(() => change({ type: "clear" }), [change]);

  const checkout = useCallback(async (split?: { firstCardCents: number }) => {
    // Read the store directly so "Buy Now" (add, then checkout) sees the new line.
    const items = getLines();
    if (items.length === 0) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(split ? { items, split } : { items }),
      });
      const data: { url?: unknown; error?: unknown } = await response.json().catch(() => ({}));
      if (response.ok && typeof data.url === "string") {
        window.location.assign(data.url);
        return; // stay "pending" while the browser leaves for Stripe
      }
      setError(typeof data.error === "string" ? data.error : GENERIC_CHECKOUT_ERROR);
    } catch {
      setError(GENERIC_CHECKOUT_ERROR);
    }
    setPending(false);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      count: cartCount(lines),
      subtotal: cartSubtotal(lines),
      hasFreight: cartHasFreight(lines),
      shipping: cartShipping(lines, parcelShippingCents),
      isOpen,
      open,
      close,
      add,
      setQuantity,
      remove,
      clear,
      splitEnabled,
      checkout,
      error,
      pending,
    }),
    [lines, parcelShippingCents, isOpen, open, close, add, setQuantity, remove, clear, splitEnabled, checkout, error, pending],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside <CartProvider>");
  return value;
}
