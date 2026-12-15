"use client";

import { useCart } from "@/components/cart/CartProvider";

interface Props {
  sku: string;
  label?: string;
  /** Adds the item and goes straight to checkout instead of opening the cart. */
  buyNow?: boolean;
  /** Spoken name for screen readers when the visible label is short (e.g. "115V"). */
  ariaLabel?: string;
  className?: string;
}

export default function AddToCartButton({ sku, label, buyNow = false, ariaLabel, className = "btn-primary px-6 py-3" }: Props) {
  const { add, open, checkout, pending } = useCart();

  function handleClick() {
    add(sku);
    open();
    if (buyNow) void checkout();
  }

  return (
    <button type="button" onClick={handleClick} disabled={buyNow && pending} aria-label={ariaLabel} className={className}>
      {label ?? (buyNow ? "Buy Now" : "Add to Cart")}
    </button>
  );
}
