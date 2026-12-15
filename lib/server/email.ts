import "server-only";
import { Resend } from "resend";
import type { OrderRecord } from "@/lib/server/orders";
import { formatCents } from "@/lib/purchasable";
import { FREIGHT_NOTICE } from "@/lib/store-copy";

export interface Mailer {
  /** Order confirmed: to the buyer and to the sales inbox. */
  orderPaid(order: OrderRecord): Promise<void>;
  /** Bank payment started but not cleared yet: to the sales inbox only. */
  orderPending(order: OrderRecord): Promise<void>;
  /** Bank payment failed: to the sales inbox only. */
  orderFailed(order: OrderRecord): Promise<void>;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function orderLines(order: OrderRecord): string[] {
  return [
    ...order.items.map(
      (item) => `${item.quantity} × ${item.name}${item.sku ? ` [${item.sku}]` : ""} — ${formatCents(item.unitAmount * item.quantity)}`,
    ),
    "",
    `Subtotal: ${formatCents(order.subtotal)}`,
    `Shipping: ${order.hasFreight ? "Freight — quoted and billed separately" : formatCents(order.shipping)}`,
    `Sales tax: ${formatCents(order.tax)}`,
    `Total charged: ${formatCents(order.total)}`,
  ];
}

function toHtml(lines: string[]): string {
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#0f172a">${lines
    .map((line) => (line === "" ? "<br>" : `<div>${escapeHtml(line)}</div>`))
    .join("")}</div>`;
}

function buyerEmail(order: OrderRecord): { subject: string; lines: string[] } {
  return {
    subject: `Your BT Engine Lab order ${order.id}`,
    lines: [
      `Thank you${order.customerName ? `, ${order.customerName}` : ""}. We've received your order.`,
      "",
      `Order: ${order.id}`,
      ...orderLines(order),
      ...(order.hasFreight ? ["", FREIGHT_NOTICE] : []),
      "",
      "Questions? Reply to this email and our team will help.",
      "BT Engine Lab LLC",
    ],
  };
}

function salesEmail(order: OrderRecord, headline: string): { subject: string; lines: string[] } {
  return {
    subject: `${headline} — order ${order.id} (${formatCents(order.total)})`,
    lines: [
      headline,
      "",
      `Order: ${order.id}`,
      `Stripe session: ${order.stripeSessionId}`,
      `Stripe customer: ${order.stripeCustomerId ?? "—"}`,
      `Buyer: ${order.customerName ?? "—"} <${order.email}>${order.phone ? `, ${order.phone}` : ""}`,
      "",
      ...orderLines(order),
      ...(order.hasFreight && order.status === "paid"
        ? ["", "Action: get a freight quote and send the buyer a Stripe invoice for it."]
        : []),
    ],
  };
}

/**
 * The order mailer. Without RESEND_API_KEY, ORDER_FROM_EMAIL or a recipient it
 * logs and skips, so a missing email setup never blocks an order.
 */
export function getMailer(): Mailer {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.ORDER_FROM_EMAIL?.trim();
  const sales = process.env.SALES_EMAIL?.trim();
  const resend = apiKey ? new Resend(apiKey) : null;

  async function send(to: string | undefined, message: { subject: string; lines: string[] }, replyTo?: string) {
    if (!resend || !from || !to) {
      console.warn(`Order email skipped (email is not configured): ${message.subject}`);
      return;
    }
    const { error } = await resend.emails.send({
      from,
      to,
      subject: message.subject,
      text: message.lines.join("\n"),
      html: toHtml(message.lines),
      ...(replyTo ? { replyTo } : {}),
    });
    if (error) console.error(`Order email failed: ${message.subject}`, error);
  }

  return {
    async orderPaid(order) {
      await send(order.email || undefined, buyerEmail(order), sales);
      await send(sales, salesEmail(order, "New paid order"), order.email || undefined);
    },
    async orderPending(order) {
      await send(sales, salesEmail(order, "Order awaiting bank payment"), order.email || undefined);
    },
    async orderFailed(order) {
      await send(sales, salesEmail(order, "Bank payment failed"), order.email || undefined);
    },
  };
}
