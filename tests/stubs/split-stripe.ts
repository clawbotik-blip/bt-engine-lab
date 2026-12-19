import { vi } from "vitest";
import type Stripe from "stripe";

interface FakeIntent {
  id: string;
  status: string;
  amount: number;
  latest_charge: { payment_method_details: { type: string; card?: { brand: string; last4: string }; affirm?: object } } | null;
}

/**
 * A Stripe stand-in that keeps payment and session state, so tests can assert
 * what actually ended up held, captured or cancelled rather than which calls
 * were made. `create` honours idempotency keys the way Stripe does.
 */
export function fakeSplitStripe() {
  const intents = new Map<string, FakeIntent>();
  const sessions = new Map<string, Record<string, unknown>>();
  const byKey = new Map<string, Record<string, unknown>>();
  const failCapture = new Set<string>();

  const intent = (id: string): FakeIntent => {
    const found = intents.get(id);
    if (!found) throw new Error(`No such payment_intent: ${id}`);
    return found;
  };

  const api = {
    paymentIntents: {
      retrieve: vi.fn(async (id: string) => ({ ...intent(id) })),
      capture: vi.fn(async (id: string) => {
        const pi = intent(id);
        if (failCapture.has(id)) throw new Error(`capture failed for ${id}`);
        if (pi.status !== "requires_capture") throw new Error(`${id} cannot be captured from ${pi.status}`);
        pi.status = "succeeded";
        return { ...pi };
      }),
      cancel: vi.fn(async (id: string) => {
        const pi = intent(id);
        if (pi.status !== "requires_capture") throw new Error(`${id} cannot be cancelled from ${pi.status}`);
        pi.status = "canceled";
        return { ...pi };
      }),
    },
    customers: { update: vi.fn(async () => ({})) },
    checkout: {
      sessions: {
        create: vi.fn(async (params: Record<string, unknown>, options?: { idempotencyKey?: string }) => {
          const key = options?.idempotencyKey;
          if (key && byKey.has(key)) return byKey.get(key)!;
          const id = `cs_part2_${sessions.size + 1}`;
          const session = { id, url: `https://checkout.stripe.test/c/${id}`, status: "open", ...params };
          sessions.set(id, session);
          if (key) byKey.set(key, session);
          return session;
        }),
        retrieve: vi.fn(async (id: string) => {
          const session = sessions.get(id);
          if (!session) throw new Error(`No such checkout.session: ${id}`);
          return session;
        }),
        expire: vi.fn(async (id: string) => {
          const session = sessions.get(id);
          if (!session) throw new Error(`No such checkout.session: ${id}`);
          if (session.status !== "open") throw new Error(`Session ${id} is ${String(session.status)}, not open`);
          session.status = "expired";
          return session;
        }),
      },
    },
  };

  return {
    stripe: api as unknown as Stripe,
    api,
    intents,
    sessions,
    /** Adds a payment in the given state (default: authorised and held). */
    addIntent(id: string, amount: number, method: { brand: string; last4: string } | "affirm", status = "requires_capture") {
      const details = method === "affirm" ? { type: "affirm", affirm: {} } : { type: "card", card: method };
      intents.set(id, { id, status, amount, latest_charge: { payment_method_details: details } });
    },
    addSession(session: Record<string, unknown> & { id: string }) {
      sessions.set(session.id, session);
    },
    failCaptureOf(id: string) {
      failCapture.add(id);
    },
    allowCaptureOf(id: string) {
      failCapture.delete(id);
    },
  };
}
