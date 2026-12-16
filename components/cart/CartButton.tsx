"use client";

import { useCart } from "@/components/cart/CartProvider";

interface Props {
  className?: string;
}

/** Navbar button that opens the cart drawer and shows how many items are in it. */
export default function CartButton({ className = "" }: Props) {
  const { count, open } = useCart();

  return (
    <button
      type="button"
      onClick={open}
      aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
      className={`relative p-2 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${className}`}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 7h12l1 13H5L6 7z" />
        <path d="M9 7V6a3 3 0 0 1 6 0v1" />
      </svg>
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-cyan-500 text-brand-navy text-[11px] font-bold leading-[18px] text-center tabular-nums">
          {count}
        </span>
      )}
    </button>
  );
}
