/** Flat shipping charge for an order that ships by parcel, in cents. */
export const DEFAULT_PARCEL_SHIPPING_CENTS = 2500;

/** The rate to charge: `PARCEL_SHIPPING_CENTS` when it is whole cents, else the default. */
export function parcelShippingCents(raw: string | undefined): number {
  const value = raw?.trim();
  if (!value || !/^\d+$/.test(value)) return DEFAULT_PARCEL_SHIPPING_CENTS;
  return Number(value);
}
