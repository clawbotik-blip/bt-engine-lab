import type { OrderRecord } from "@/lib/server/orders";
import type { SplitRecord } from "@/lib/server/split-store";
import { formatCents } from "@/lib/purchasable";
import { FREIGHT_NOTICE } from "@/lib/store-copy";
import { BUSINESS, POLICY_LINKS } from "@/lib/business";
import { SITE_URL } from "@/lib/site-url";

/** Content id of the inline logo image; the mailer attaches the PNG under it. */
export const LOGO_CID = "bt-engine-lab-logo";

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

/* The site's palette (tailwind.config.ts). */
const NAVY = "#0B1F3A";
const CYAN = "#06B6D4";
const CYAN_DARK = "#0891b2";
const INK = "#0F172A";
const MUTED = "#64748B";
const LINE = "#E2E8F0";
const PAGE = "#F1F5F9";
const SOFT = "#F8FAFC";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const FREIGHT_SHIPPING_LABEL = "Quoted and billed separately";
const FREIGHT_ACTION = "Action: get a freight quote and send the buyer a Stripe invoice for it.";

/** A short reference people can read out: the last eight characters of the order id. */
export function orderReference(orderId: string): string {
  return orderId.slice(-8).toUpperCase();
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function orderDate(order: OrderRecord): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "America/Los_Angeles",
  }).format(order.createdAt);
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** The shipping address Stripe collected, as display lines. Empty when there is none. */
function addressLines(shippingAddress: unknown): string[] {
  if (!shippingAddress || typeof shippingAddress !== "object") return [];
  const details = shippingAddress as { name?: unknown; address?: unknown };
  const address = (details.address && typeof details.address === "object" ? details.address : {}) as Record<
    string,
    unknown
  >;
  // A name alone is not an address.
  if (!str(address.line1)) return [];
  const cityLine = [[str(address.city), str(address.state)].filter(Boolean).join(", "), str(address.postal_code)]
    .filter(Boolean)
    .join(" ");
  const country = str(address.country);
  const lines = [str(details.name), str(address.line1), str(address.line2), cityLine];
  if (country && country !== "US") lines.push(country);
  return lines.filter(Boolean);
}

function shippingAmount(order: OrderRecord): string {
  return order.hasFreight ? FREIGHT_SHIPPING_LABEL : formatCents(order.shipping);
}

function totalLabel(order: OrderRecord): string {
  return order.status === "paid" ? "Total paid" : "Order total";
}

/** "Visa ending 4242 — $2,744.69" for each card of an order split across two. Empty otherwise. */
function paymentLines(order: OrderRecord): string[] {
  if (order.payments.length < 2) return [];
  return order.payments.map((payment) => {
    const brand = payment.brand
      ? payment.brand.replace(/_/g, " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
      : "Card";
    return `${brand}${payment.last4 ? ` ending ${payment.last4}` : ""} — ${formatCents(payment.amount)}`;
  });
}

const TWO_CARDS_TITLE = "Paid in two payments";

/* ---------- plain text ---------- */

function textOrderLines(order: OrderRecord): string[] {
  return [
    ...order.items.map(
      (item) =>
        `${item.quantity} × ${item.name}${item.sku ? ` [${item.sku}]` : ""} — ${formatCents(item.unitAmount * item.quantity)}`,
    ),
    "",
    `Subtotal: ${formatCents(order.subtotal)}`,
    `Shipping: ${shippingAmount(order)}`,
    `Sales tax: ${formatCents(order.tax)}`,
    `${totalLabel(order)}: ${formatCents(order.total)}`,
    ...(paymentLines(order).length ? ["", `${TWO_CARDS_TITLE}:`, ...paymentLines(order)] : []),
  ];
}

function textAddress(order: OrderRecord, title: string): string[] {
  const lines = addressLines(order.shippingAddress);
  return lines.length ? ["", `${title}:`, ...lines] : [];
}

/* ---------- HTML pieces ---------- */

function eyebrow(label: string, color = CYAN_DARK): string {
  return `<div style="font-size:11px;line-height:16px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${color}">${esc(label)}</div>`;
}

function sectionTitle(label: string): string {
  return `<div style="font-size:11px;line-height:16px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:${MUTED};padding-bottom:8px">${esc(label)}</div>`;
}

function itemsTable(order: OrderRecord): string {
  const rows = order.items
    .map(
      (item) => `<tr>
<td style="padding:14px 0;border-bottom:1px solid ${LINE};vertical-align:top">
<div style="font-size:15px;line-height:22px;font-weight:600;color:${INK}">${esc(item.name)}</div>
<div style="font-size:13px;line-height:20px;color:${MUTED}">${item.sku ? `${esc(item.sku)} &nbsp;·&nbsp; ` : ""}Qty ${item.quantity}${item.quantity > 1 ? ` × ${formatCents(item.unitAmount)}` : ""}</div>
</td>
<td align="right" style="padding:14px 0 14px 16px;border-bottom:1px solid ${LINE};vertical-align:top;white-space:nowrap;font-size:15px;line-height:22px;font-weight:600;color:${INK}">${formatCents(item.unitAmount * item.quantity)}</td>
</tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${LINE}">${rows}</table>`;
}

function totalsTable(order: OrderRecord): string {
  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 0;font-size:14px;line-height:20px;color:${MUTED}">${esc(label)}</td><td align="right" style="padding:4px 0;font-size:14px;line-height:20px;color:${INK}">${esc(value)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">
${row("Subtotal", formatCents(order.subtotal))}
${row("Shipping", shippingAmount(order))}
${row("Sales tax", formatCents(order.tax))}
<tr><td colspan="2" style="padding-top:10px"><div style="border-top:2px solid ${NAVY};font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td style="padding-top:10px;font-size:16px;line-height:24px;font-weight:700;color:${NAVY}">${totalLabel(order)}</td><td align="right" style="padding-top:10px;font-size:20px;line-height:24px;font-weight:700;color:${NAVY}">${formatCents(order.total)}</td></tr>
</table>${paymentsBlock(order)}`;
}

/** Under the totals of an order split across two cards: what each card was charged. */
function paymentsBlock(order: OrderRecord): string {
  const lines = paymentLines(order);
  if (!lines.length) return "";
  return `<div style="margin-top:16px;text-align:right;font-size:13px;line-height:20px;color:${MUTED}"><strong style="color:${INK}">${TWO_CARDS_TITLE}</strong><br>${lines.map(esc).join("<br>")}</div>`;
}

function callout(text: string, accent = CYAN): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr>
<td style="background:${SOFT};border-left:4px solid ${accent};border-radius:6px;padding:14px 16px;font-size:14px;line-height:21px;color:${INK}">${esc(text)}</td>
</tr></table>`;
}

function addressBlock(order: OrderRecord, title: string): string {
  const lines = addressLines(order.shippingAddress);
  if (!lines.length) return "";
  return `<div style="margin-top:28px">${sectionTitle(title)}<div style="font-size:14px;line-height:22px;color:${INK}">${lines.map(esc).join("<br>")}</div></div>`;
}

function layout({ preheader, body, footer }: { preheader: string; body: string; footer: string }): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${esc(BUSINESS.name)}</title>
</head>
<body style="margin:0;padding:0;background:${PAGE};font-family:${FONT};color:${INK};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${PAGE}">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAGE}">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid ${LINE}">
<tr><td style="background:${NAVY};padding:24px 28px">
<img src="cid:${LOGO_CID}" alt="${esc(BUSINESS.name)}" width="232" height="48" style="display:block;border:0;outline:none;width:232px;max-width:100%;height:auto;color:#ffffff;font-size:20px;font-weight:700">
</td></tr>
<tr><td style="background:${CYAN};height:4px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:32px 28px 28px">${body}</td></tr>
<tr><td style="background:${SOFT};border-top:1px solid ${LINE};padding:20px 28px;font-size:12px;line-height:19px;color:${MUTED}">${footer}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function referenceBox(order: OrderRecord): string {
  const cell = (label: string, value: string, align: "left" | "right") =>
    `<td align="${align}" style="padding:14px 16px;vertical-align:top"><div style="font-size:11px;line-height:16px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${MUTED}">${label}</div><div style="font-size:16px;line-height:24px;font-weight:700;color:${NAVY}">${esc(value)}</div></td>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;background:${SOFT};border:1px solid ${LINE};border-radius:10px"><tr>
${cell("Order", `#${orderReference(order.id)}`, "left")}
${cell("Date", orderDate(order), "right")}
</tr></table>`;
}

/* ---------- the two emails ---------- */

/** The receipt the buyer gets once the order is paid. */
export function renderBuyerEmail(order: OrderRecord): RenderedEmail {
  const ref = orderReference(order.id);
  const heading = order.customerName ? `Thank you, ${order.customerName}.` : "Thank you for your order.";
  const intro = order.hasFreight
    ? "We've received your order and your payment. We'll email you the freight quote and the lead time next."
    : "We've received your order and your payment. We'll email you again when it ships.";

  const body = `${eyebrow("Order confirmed")}
<h1 style="margin:6px 0 10px;font-size:24px;line-height:32px;font-weight:700;color:${NAVY}">${esc(heading)}</h1>
<p style="margin:0;font-size:15px;line-height:24px;color:#334155">${esc(intro)}</p>
${referenceBox(order)}
${sectionTitle("Your order")}
${itemsTable(order)}
${totalsTable(order)}
${order.hasFreight ? callout(FREIGHT_NOTICE) : ""}
${addressBlock(order, "Shipping to")}
<div style="margin-top:28px;padding-top:20px;border-top:1px solid ${LINE};font-size:14px;line-height:22px;color:#334155">
<strong style="color:${NAVY}">Questions about your order?</strong><br>
Reply to this email or call <a href="${BUSINESS.phoneHref}" style="color:${CYAN_DARK};text-decoration:none;font-weight:600">${esc(BUSINESS.phoneDisplay)}</a>, ${esc(BUSINESS.hours)}.
</div>`;

  const footer = `<strong style="color:${INK}">${esc(BUSINESS.legalName)}</strong><br>
${BUSINESS.addressLines.map(esc).join(", ")}<br>
${POLICY_LINKS.map((link) => `<a href="${SITE_URL}${link.href}" style="color:${CYAN_DARK};text-decoration:none">${esc(link.label)}</a>`).join(" &nbsp;·&nbsp; ")}`;

  const text = [
    heading,
    intro,
    "",
    `Order #${ref}`,
    `Date: ${orderDate(order)}`,
    "",
    ...textOrderLines(order),
    ...(order.hasFreight ? ["", FREIGHT_NOTICE] : []),
    ...textAddress(order, "Shipping to"),
    "",
    `Questions? Reply to this email or call ${BUSINESS.phoneDisplay}, ${BUSINESS.hours}.`,
    "",
    BUSINESS.legalName,
    BUSINESS.addressLines.join(", "),
  ].join("\n");

  return {
    subject: `Your ${BUSINESS.name} order #${ref}`,
    text,
    html: layout({ preheader: `Order #${ref} is confirmed. ${totalLabel(order)}: ${formatCents(order.total)}.`, body, footer }),
  };
}

/**
 * The alert the sales inbox gets when an order split across two cards needs a
 * person: `detail` says what happened. It names both payments so they can be
 * found, finished or refunded in the Stripe dashboard.
 */
export function renderSplitAttentionEmail(split: SplitRecord, detail: string): RenderedEmail {
  const rows: [string, string][] = [
    ["Items subtotal", formatCents(split.subtotal)],
    ["First card's share", formatCents(split.firstCardCents)],
    ["Second card's share", formatCents(split.subtotal - split.firstCardCents)],
    ["First payment", split.part1PaymentId ?? "—"],
    ["Second payment", split.part2PaymentId ?? "—"],
    ["Stripe customer", split.stripeCustomerId ?? "—"],
    ["Split id", split.id],
  ];
  const items = split.items.map((item) => `${item.quantity} × ${item.name}`);
  const cell = `padding:3px 12px 3px 0;font-size:13px;line-height:20px;vertical-align:top`;

  const body = `${eyebrow("Action needed", "#DC2626")}
<h1 style="margin:6px 0 4px;font-size:24px;line-height:32px;font-weight:700;color:${NAVY}">A split payment needs attention</h1>
${callout(detail, "#DC2626")}
<div style="margin-top:28px">${sectionTitle("Payments")}
<table role="presentation" cellpadding="0" cellspacing="0">
${rows.map(([label, value]) => `<tr><td style="${cell};color:${MUTED};white-space:nowrap">${esc(label)}</td><td style="${cell};color:${INK};word-break:break-all">${esc(value)}</td></tr>`).join("\n")}
</table></div>
<div style="margin-top:28px">${sectionTitle("Items")}<div style="font-size:14px;line-height:22px;color:${INK}">${items.map(esc).join("<br>")}</div></div>
<p style="margin:28px 0 0;font-size:14px;line-height:22px;color:${INK}">Look up both payments in the Stripe dashboard, then finish or refund them so the buyer is charged on both cards or on neither.</p>`;

  const text = [
    "Action needed: a split payment needs attention",
    "",
    detail,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    "Items:",
    ...items.map((line) => `  ${line}`),
    "",
    "Look up both payments in the Stripe dashboard, then finish or refund them so the buyer is charged on both cards or on neither.",
  ].join("\n");

  return {
    subject: `Action needed: split payment ${split.id.slice(-8).toUpperCase()} (${formatCents(split.subtotal)})`,
    text,
    html: layout({
      preheader: detail,
      body,
      footer: `Sent by the ${esc(BUSINESS.name)} website to the sales inbox.`,
    }),
  };
}

/** The notice the sales inbox gets: `headline` says what happened to the order. */
export function renderSalesEmail(order: OrderRecord, headline: string): RenderedEmail {
  const ref = orderReference(order.id);
  const accent = order.status === "paid" ? CYAN_DARK : order.status === "failed" ? "#DC2626" : "#D97706";
  const freightAction = order.hasFreight && order.status === "paid";
  const link = `color:${CYAN_DARK};text-decoration:none;font-weight:600`;

  const buyerLines = [
    order.customerName ? `<strong style="color:${INK}">${esc(order.customerName)}</strong>` : "",
    order.email ? `<a href="mailto:${esc(order.email)}" style="${link}">${esc(order.email)}</a>` : "",
    order.phone ? `<a href="tel:${esc(order.phone)}" style="${link}">${esc(order.phone)}</a>` : "",
  ].filter(Boolean);

  const idRow = (label: string, value: string) =>
    `<tr><td style="padding:3px 12px 3px 0;font-size:12px;line-height:18px;color:${MUTED};white-space:nowrap;vertical-align:top">${label}</td><td style="padding:3px 0;font-size:12px;line-height:18px;color:${INK};font-family:ui-monospace,Menlo,Consolas,monospace;word-break:break-all">${esc(value)}</td></tr>`;

  const body = `${eyebrow(headline, accent)}
<h1 style="margin:6px 0 4px;font-size:30px;line-height:38px;font-weight:700;color:${NAVY}">${formatCents(order.total)}</h1>
<p style="margin:0;font-size:14px;line-height:22px;color:${MUTED}">Order #${ref} &nbsp;·&nbsp; ${esc(orderDate(order))}</p>
${freightAction ? callout(FREIGHT_ACTION, "#D97706") : ""}
<div style="margin-top:28px">${sectionTitle("Buyer")}<div style="font-size:14px;line-height:22px;color:${INK}">${buyerLines.join("<br>") || "—"}</div></div>
${addressBlock(order, "Ship to")}
<div style="margin-top:28px">${sectionTitle("Items")}</div>
${itemsTable(order)}
${totalsTable(order)}
<div style="margin-top:28px;padding-top:20px;border-top:1px solid ${LINE}">${sectionTitle("Reference")}
<table role="presentation" cellpadding="0" cellspacing="0">
${idRow("Order id", order.id)}
${idRow("Stripe session", order.stripeSessionId)}
${idRow("Stripe customer", order.stripeCustomerId ?? "—")}
${order.payments.map((payment, i) => idRow(`Payment ${i + 1}`, payment.paymentIntentId)).join("\n")}
</table></div>`;

  const footer = `Sent by the ${esc(BUSINESS.name)} website to the sales inbox. Reply to this email to write to the buyer.`;

  const text = [
    headline,
    "",
    `Order #${ref} — ${orderDate(order)}`,
    `Buyer: ${order.customerName ?? "—"} <${order.email}>${order.phone ? `, ${order.phone}` : ""}`,
    ...textAddress(order, "Ship to"),
    "",
    ...textOrderLines(order),
    ...(freightAction ? ["", FREIGHT_ACTION] : []),
    "",
    `Order id: ${order.id}`,
    `Stripe session: ${order.stripeSessionId}`,
    `Stripe customer: ${order.stripeCustomerId ?? "—"}`,
    ...order.payments.map((payment, i) => `Payment ${i + 1}: ${payment.paymentIntentId}`),
  ].join("\n");

  return {
    subject: `${headline} — #${ref} (${formatCents(order.total)})`,
    text,
    html: layout({ preheader: `${order.customerName ?? order.email} · ${formatCents(order.total)}`, body, footer }),
  };
}
