import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/server/db";
import { cancelSplit } from "@/lib/server/split-flow";
import { prismaSplitStore } from "@/lib/server/split-store";
import { getStripe } from "@/lib/server/stripe";
import { requestSiteUrl } from "@/lib/site-url";

export const runtime = "nodejs";

const cancelRequestSchema = z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/) }).strict();

/**
 * "Cancel this order" between the two payments of a split: releases the hold
 * on the first card now rather than when the second payment page expires. The
 * split's id is the only thing needed and all it can do is release that hold,
 * so knowing the id (it is in the buyer's own address bar) is authority enough.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = cancelRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "That order could not be found." }, { status: 400 });
  }

  const stripe = getStripe();
  const db = getDb();
  if (!stripe || !db) {
    return NextResponse.json({ error: "Checkout is not available right now." }, { status: 503 });
  }

  try {
    const cancelled = await cancelSplit(parsed.data.id, {
      store: prismaSplitStore(db),
      stripe,
      siteUrl: requestSiteUrl(request),
    });
    return NextResponse.json({ cancelled });
  } catch (err) {
    console.error("Split cancel error:", err);
    return NextResponse.json({ error: "We couldn't cancel just now. Please try again." }, { status: 502 });
  }
}
