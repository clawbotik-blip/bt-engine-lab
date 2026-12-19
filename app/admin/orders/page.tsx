import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { checkAdminRequest } from "@/lib/server/admin-auth";
import { getDb } from "@/lib/server/db";
import { orderRecordFromRow, type OrderRecord, type OrderStatus } from "@/lib/server/orders";
import { attachSplitPayments } from "@/lib/server/split-store";
import { formatCents } from "@/lib/purchasable";

export const metadata: Metadata = {
  title: "Orders",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<OrderStatus, string> = {
  paid: "bg-emerald-50 text-emerald-700",
  pending: "bg-amber-50 text-amber-700",
  failed: "bg-red-50 text-red-700",
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  paid: "Paid",
  pending: "Awaiting bank payment",
  failed: "Payment failed",
};

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Los_Angeles",
});

type OrdersResult = { state: "ok"; orders: OrderRecord[] } | { state: "unconfigured" } | { state: "unreachable" };

async function loadOrders(): Promise<OrdersResult> {
  const db = getDb();
  if (!db) return { state: "unconfigured" };
  try {
    const rows = await db.order.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
    return { state: "ok", orders: await attachSplitPayments(db, rows.map(orderRecordFromRow)) };
  } catch (err) {
    console.error("Could not load orders:", err);
    return { state: "unreachable" };
  }
}

export default async function AdminOrdersPage() {
  // proxy.ts already guards /admin; checking again here means the page does
  // not rely on that one file being in place.
  const authorization = (await headers()).get("authorization");
  if (checkAdminRequest(authorization) !== "ok") notFound();

  const result = await loadOrders();
  const orders = result.state === "ok" ? result.orders : [];

  return (
    <div className="pt-28 pb-20">
      <div className="container-wide">
        <p className="eyebrow mb-2">Admin</p>
        <h1 className="text-3xl font-bold text-brand-navy mb-2">Orders</h1>
        <p className="text-sm text-slate-500 mb-8">
          The 200 most recent orders, newest first. Times are Pacific. Refunds and freight invoices are handled in the
          Stripe dashboard. An order split into two payments has two payments to refund there.
        </p>

        {result.state === "unconfigured" ? (
          <p className="rounded-xl border border-slate-100 bg-brand-light p-8 text-slate-600">
            Database not configured. Set <code className="font-mono text-sm">DATABASE_URL</code> to see orders.
          </p>
        ) : result.state === "unreachable" ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-8 text-red-800">
            Couldn&apos;t reach the orders database. Check <code className="font-mono text-sm">DATABASE_URL</code> and that{" "}
            <code className="font-mono text-sm">npm run db:push</code> has been run, then reload. Orders are also listed
            in the Stripe dashboard.
          </p>
        ) : orders.length === 0 ? (
          <p className="rounded-xl border border-slate-100 bg-brand-light p-8 text-slate-600">No orders yet.</p>
        ) : (
          <div className="rounded-xl border border-slate-100 overflow-x-auto">
            <table className="w-full text-sm min-w-[860px]">
              <thead>
                <tr className="bg-brand-navy text-white text-left">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Buyer</th>
                  <th className="px-4 py-3 font-medium">Items</th>
                  <th className="px-4 py-3 font-medium text-right">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order, i) => (
                  <tr key={order.id} className={`align-top ${i % 2 === 0 ? "bg-brand-light" : "bg-white"}`}>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{dateFormat.format(order.createdAt)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{order.id}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {order.customerName && <div className="font-medium">{order.customerName}</div>}
                      <div className="text-slate-500">{order.email}</div>
                      {order.phone && <div className="text-slate-500">{order.phone}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <ul role="list" className="space-y-1">
                        {order.items.map((item) => (
                          <li key={`${item.sku}-${item.name}`}>
                            {item.quantity} × <span className="font-mono text-xs">{item.sku || "—"}</span>{" "}
                            <span className="text-slate-500">{item.name}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-brand-navy tabular-nums whitespace-nowrap">
                      {formatCents(order.total)}
                      {order.payments.length > 1 && (
                        <div className="mt-1 text-xs font-normal text-slate-500">
                          <div className="font-semibold text-slate-600">{order.payments.length} payments</div>
                          {order.payments.map((payment) => (
                            <div key={payment.paymentIntentId}>
                              {payment.brand ?? "card"} {payment.last4 ? `••${payment.last4}` : ""} {formatCents(payment.amount)}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[order.status]}`}>
                        {STATUS_LABEL[order.status]}
                      </span>
                      {order.hasFreight && order.status === "paid" && (
                        <span className="mt-1 block text-xs font-semibold text-cyan-700 whitespace-nowrap">Freight to bill</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
