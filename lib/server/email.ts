import "server-only";
import { Resend } from "resend";
import type { OrderRecord } from "@/lib/server/orders";
import { EMAIL_LOGO_PNG_BASE64 } from "@/lib/server/email-logo";
import type { SplitRecord } from "@/lib/server/split-store";
import {
  LOGO_CID,
  renderBuyerEmail,
  renderSalesEmail,
  renderSplitAttentionEmail,
  type RenderedEmail,
} from "@/lib/server/email-template";

export interface Mailer {
  /** Order confirmed: to the buyer and to the sales inbox. */
  orderPaid(order: OrderRecord): Promise<void>;
  /** Bank payment started but not cleared yet: to the sales inbox only. */
  orderPending(order: OrderRecord): Promise<void>;
  /** Bank payment failed: to the sales inbox only. */
  orderFailed(order: OrderRecord): Promise<void>;
  /** An order split across two cards needs a person to look at it: to the sales inbox only. */
  splitNeedsAttention(split: SplitRecord, detail: string): Promise<void>;
}

/** The logo the HTML shows, sent inline so it appears without a remote image request. */
const LOGO_ATTACHMENT = {
  filename: "bt-engine-lab-logo.png",
  content: EMAIL_LOGO_PNG_BASE64,
  contentType: "image/png",
  contentId: LOGO_CID,
};

interface Delivery {
  to: string | undefined;
  message: RenderedEmail;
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
          text: message.text,
          html: message.html,
          attachments: [LOGO_ATTACHMENT],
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
    message: renderSalesEmail(order, headline),
    replyTo: order.email || undefined,
    key: key(order, "sales"),
  });

  return {
    orderPaid(order) {
      return sendAll(order, [
        { to: order.email || undefined, message: renderBuyerEmail(order), replyTo: sales, key: key(order, "buyer") },
        toSales(order, "New paid order"),
      ]);
    },
    orderPending(order) {
      return sendAll(order, [toSales(order, "Order awaiting bank payment")]);
    },
    orderFailed(order) {
      return sendAll(order, [toSales(order, "Bank payment failed")]);
    },
    async splitNeedsAttention(split, detail) {
      const sent = await send({
        to: sales,
        message: renderSplitAttentionEmail(split, detail),
        key: `split-${split.id}-attention`,
      });
      if (!sent) throw new Error(`The alert for split ${split.id} could not be sent`);
    },
  };
}
