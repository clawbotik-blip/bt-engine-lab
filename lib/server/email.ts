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

interface Message {
  subject: string;
  lines: string[];
}

interface Delivery {
  to: string | undefined;
  message: Message;
  replyTo?: string;
  /** Stable per order, status and recipient, so a retried webhook cannot send it twice. */
  key: string;
}

/**
 * The order mailer. Without RESEND_API_KEY, ORDER_FROM_EMAIL or a recipient it
 * logs and skips, so a missing email setup never blocks an order. When email is
 * set up and a send fails, the method throws after trying every recipient, so
 * the caller can retry.
 */
export function getMailer(): Mailer {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.ORDER_FROM_EMAIL?.trim();
  const sales = process.env.SALES_EMAIL?.trim();
  const resend = apiKey ? new Resend(apiKey) : null;

  async function send({ to, message, replyTo, key }: Delivery): Promise<boolean> {
    if (!resend || !from || !to) {
      console.warn(`Order email skipped (email is not configured): ${message.subject}`);
      return true;
    }
    try {
      const { error } = await resend.emails.send(
        {
          from,
          to,
          subject: message.subject,
          text: message.lines.join("\n"),
          html: toHtml(message.lines),
          ...(replyTo ? { replyTo } : {}),
        },
        { idempotencyKey: key },
      );
      if (!error) return true;
      console.error(`Order email failed: ${message.subject}`, error);
    } catch (err) {
      console.error(`Order email failed: ${message.subject}`, err);
    }
    return false;
  }

  async function sendAll(order: OrderRecord, deliveries: Delivery[]): Promise<void> {
    const results = await Promise.all(deliveries.map(send));
    if (results.includes(false)) throw new Error(`An order email for ${order.id} could not be sent`);
  }

  const key = (order: OrderRecord, recipient: string) => `order-${order.id}-${order.status}-${recipient}`;
  const toSales = (order: OrderRecord, headline: string): Delivery => ({
    to: sales,
    message: salesEmail(order, headline),
    replyTo: order.email || undefined,
    key: key(order, "sales"),
  });

  return {
    orderPaid(order) {
      return sendAll(order, [
        { to: order.email || undefined, message: buyerEmail(order), replyTo: sales, key: key(order, "buyer") },
        toSales(order, "New paid order"),
      ]);
    },
    orderPending(order) {
      return sendAll(order, [toSales(order, "Order awaiting bank payment")]);
    },
    orderFailed(order) {
      return sendAll(order, [toSales(order, "Bank payment failed")]);
    },
  };
}
