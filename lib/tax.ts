/**
 * Stripe Tax product code applied to everything the store sells.
 * "txcd_99999999" is Stripe's general "tangible goods" code. Confirm the right
 * code with an accountant before going live (see the README go-live checklist).
 * Used by both checkout and the Stripe sync script so they cannot tax differently.
 */
export const PRODUCT_TAX_CODE = "txcd_99999999";
