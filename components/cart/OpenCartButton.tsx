"use client";

import { useCart } from "@/components/cart/CartProvider";

interface Props {
  className?: string;
  children: React.ReactNode;
}

/** A button that opens the cart drawer, for use on server-rendered pages. */
export default function OpenCartButton({ className, children }: Props) {
  const { open } = useCart();
  return (
    <button type="button" onClick={open} className={className}>
      {children}
    </button>
  );
}
