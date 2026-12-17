"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import Breadcrumbs from "../ui/Breadcrumbs";
import Button from "../ui/Button";
import AddressLines from "../address/AddressLines";
import CancelOrderDialog from "./CancelOrderDialog";
import { OrderStatusBadge, PaymentStatusBadge, ShipmentStatusBadge } from "./OrderStatusBadge";
import ShipmentTimeline from "./ShipmentTimeline";
import { useOrder } from "@/lib/hooks/useOrder";
import { useCancelOrder } from "@/lib/hooks/useCancelOrder";
import PayNowControl from "./PayNowControl";
import { formatCountdown, useSecondsLeft } from "@/lib/hooks/useSecondsLeft";
import { useRequireAuth } from "@/lib/auth/useRequireAuth";
import { resolveMediaUrl } from "@/lib/api/client";
import { ApiError } from "@/lib/api/ApiError";
import {
  isCancellable,
  ORDER_STATUS_LABELS,
  SHIPMENT_STATUS_LABELS,
  type OrderStatus,
  type ShipmentStatus,
} from "@/lib/api/order";
import { trackEvent } from "@/lib/analytics/events";
import { toEcommerceItem } from "@/lib/analytics/ecommerce";
import { IconPackage, IconTruck } from "../ui/icons";
import { offerSummaryLabel } from "@/lib/offers/matching";

// GA4 has no separate "thank you" page here — checkout redirects straight to
// this permanent order page, and the customer can come back to it any time.
// A localStorage flag is the standard workaround: fire `purchase` once per
// order, on the first render where it's no longer PENDING_PAYMENT, and never
// again for that order number even across tabs/sessions.
function markPurchaseTracked(orderNumber: string): boolean {
  try {
    const key = `kaicho-purchase-tracked:${orderNumber}`;
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, "1");
    return true;
  } catch {
    // Storage blocked (private mode, cleared site data): can't dedupe, so
    // don't fire — a missed conversion is safer than silently double- or
    // triple-counting revenue on every reload.
    return false;
  }
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** statusHistory entries carry a raw status string from the backend; fall
 *  back to the raw value if it's ever one this build doesn't know about. */
function labelForStatus(status: string): string {
  return ORDER_STATUS_LABELS[status as OrderStatus] ?? status;
}

export default function OrderDetailClient({ orderNumber }: { orderNumber: string }) {
  const { isAuthorized, authState, refetch: refetchUser } = useRequireAuth();
  const { data: order, isLoading, isError, error, refetch } = useOrder(isAuthorized ? orderNumber : "");
  const cancelMutation = useCancelOrder();
  const [paying, setPaying] = useState(false);
  const secondsLeft = useSecondsLeft(order?.payBy);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    // CANCELLED is also how an unpaid order ends up (customer cancels it, or
    // its payment window expires), so it is never a purchase.
    if (!order || order.status === "PENDING_PAYMENT" || order.status === "CANCELLED") return;
    if (!markPurchaseTracked(order.orderNumber)) return;
    trackEvent("purchase", {
      transaction_id: order.orderNumber,
      currency: "INR",
      value: order.pricing.grandTotal,
      items: order.items.map((item) =>
        toEcommerceItem({ id: item.productId, name: item.name, price: item.unitPrice, quantity: item.quantity })
      ),
    });
  }, [order]);

  const payWindowOpen = Boolean(order?.payBy) && secondsLeft > 0;
  const expired = Boolean(order?.payBy) && secondsLeft === 0;
  useEffect(() => {
    if (expired) void refetch();
  }, [expired, refetch]);

  const breadcrumbs = [
    { label: "Home", href: "/" },
    { label: "My Account", href: "/profile" },
    { label: `Order ${orderNumber}`, href: `/orders/${orderNumber}` },
  ];

  if (authState === "error") {
    return (
      <section className="mx-auto flex max-w-[1280px] flex-col items-center justify-center gap-3 px-5 py-24 text-center sm:px-6 lg:px-8">
        <p className="text-sm font-semibold text-ink">Couldn&apos;t load your account.</p>
        <button
          type="button"
          onClick={() => refetchUser()}
          className="mt-2 rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          Retry
        </button>
      </section>
    );
  }

  if (!isAuthorized || isLoading) {
    return (
      <section className="mx-auto flex max-w-[1280px] items-center justify-center px-5 py-24 sm:px-6 lg:px-8">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
      </section>
    );
  }

  if (isError || !order) {
    const status = error instanceof ApiError ? error.status : 0;
    const notFound = status === 404 || status === 403;
    return (
      <section className="mx-auto max-w-[1280px] px-5 py-8 sm:px-6 sm:py-10 lg:px-8">
        <Breadcrumbs items={breadcrumbs} className="mb-4" />
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-20 text-center">
          <IconPackage className="h-10 w-10 text-ink-faint" />
          <p className="mt-4 text-base font-semibold text-ink">
            {notFound ? "We couldn't find that order" : "Couldn't load this order"}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {notFound
              ? "It may have been removed, or it belongs to a different account."
              : "This looks like a connection problem. Try again in a moment."}
          </p>
          {notFound ? (
            <Button href="/profile" className="mt-6">
              View my orders
            </Button>
          ) : (
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-6 rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
            >
              Try again
            </button>
          )}
        </div>
      </section>
    );
  }

  const canCancel = isCancellable(order.status);
  const shipment = order.shipment;

  // Detailed log below the visual timeline: prefer the shipment's own history
  // (finer-grained — Packed / In transit have no order-status equivalent),
  // falling back to the order status history when there's no shipment yet.
  const detailLog =
    shipment && shipment.history.length > 0
      ? shipment.history.map((entry) => ({
          label: SHIPMENT_STATUS_LABELS[entry.status as ShipmentStatus] ?? entry.status,
          at: entry.at,
          note: entry.note,
        }))
      : order.statusHistory.map((entry) => ({
          label: labelForStatus(entry.status),
          at: entry.at,
          note: entry.note,
        }));

  return (
    <section className="mx-auto max-w-[1280px] px-5 py-8 sm:px-6 sm:py-10 lg:px-8">
      <Breadcrumbs items={breadcrumbs} className="mb-4" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-brand sm:text-3xl">
            Order {order.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />
          {/* "Payment pending" would show twice (order + payment pill) */}
          {!(order.status === "PENDING_PAYMENT" && order.paymentStatus === "PENDING") && (
            <PaymentStatusBadge status={order.paymentStatus} />
          )}
        </div>
      </div>

      {order.status === "PENDING_PAYMENT" && (
        <div role="status" className="mt-4 rounded-xl bg-gold/10 p-4 text-sm text-gold">
          {order.paymentMethod === "RAZORPAY" && payWindowOpen ? (
            <>
              <p className="font-semibold">
                Your payment is incomplete. Pay within{" "}
                <span className="tabular-nums">{formatCountdown(secondsLeft)}</span> to confirm your order —
                after that it is cancelled automatically and the items are released.
              </p>
              {order.payment?.lastFailureReason && (
                <p className="mt-1.5 font-normal">Last attempt failed: {order.payment.lastFailureReason}</p>
              )}
            </>
          ) : (
            <p className="font-semibold">
              {order.paymentMethod === "RAZORPAY"
                ? "The payment window for this order has closed, so it can't be paid any more. It will be cancelled automatically and the items released — please place a new order."
                : "We haven't received your payment yet. Unpaid orders are cancelled automatically after a short while and the items released back into stock."}
            </p>
          )}
        </div>
      )}

      {order.status === "CANCELLED" && order.cancelReason && (
        <p className="mt-4 rounded-xl bg-sale/10 p-4 text-sm text-sale">
          <span className="font-semibold">Cancellation reason:</span> {order.cancelReason}
        </p>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Items */}
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-ink">
              {order.items.length} {order.items.length === 1 ? "item" : "items"}
            </h2>
            <ul className="mt-4 divide-y divide-border">
              {order.items.map((item) => (
                <li key={item.productId} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-cream">
                    {item.imageUrl ? (
                      <Image
                        src={resolveMediaUrl(item.imageUrl)}
                        alt={item.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-ink-faint">
                        No image
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold text-ink">{item.name}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">SKU {item.sku}</p>
                    {item.selectionType === "PACK" && item.packBreakdown?.length ? (
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {item.packBreakdown.map((l) => `${l.packName} × ${l.packCount}`).join(" + ")}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Qty {item.quantity} × Rs. {item.unitPrice.toFixed(2)}
                      </p>
                    )}
                    {(item.freeQuantity ?? 0) > 0 && (
                      <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold leading-snug text-brand">
                        <span className="rounded bg-brand px-1 text-[10px] uppercase tracking-wide text-white">Free</span>
                        <span>{item.freeQuantity} free item{item.freeQuantity === 1 ? "" : "s"}</span>
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right text-sm font-bold text-ink">
                    {(item.offerDiscount ?? 0) > 0 ? (
                      <>
                        <span className="block text-[11px] font-medium text-ink-faint line-through">
                          Rs. {item.lineTotal.toFixed(2)}
                        </span>
                        Rs. {(item.lineTotal - (item.offerDiscount ?? 0)).toFixed(2)}
                      </>
                    ) : (
                      <>Rs. {item.lineTotal.toFixed(2)}</>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Delivery progress / status timeline */}
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-ink">
              {shipment ? "Delivery progress" : "Order timeline"}
            </h2>

            {shipment && (
              <div className="mt-5">
                <ShipmentTimeline shipment={shipment} />
              </div>
            )}

            {detailLog.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">No updates yet.</p>
            ) : (
              <ol className={shipment ? "mt-6 space-y-0 border-t border-border pt-5" : "mt-4 space-y-0"}>
                {detailLog.map((entry, i) => {
                  const isLatest = i === detailLog.length - 1;
                  return (
                    <li key={`${entry.label}-${entry.at}-${i}`} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <span
                          className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                            isLatest ? "bg-brand" : "bg-border"
                          }`}
                        />
                        {!isLatest && <span className="w-px flex-1 bg-border" />}
                      </div>
                      <div className={isLatest ? "pb-0" : "pb-5"}>
                        <p className="text-sm font-semibold text-ink">{entry.label}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">{formatDateTime(entry.at)}</p>
                        {entry.note && <p className="mt-1 text-sm text-ink-muted">{entry.note}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        <div className="space-y-6 lg:col-span-1">
          {/* Totals */}
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-ink">Payment</h2>
            <div className="mt-4 space-y-2.5 border-b border-border pb-4 text-sm">
              <div className="flex items-start justify-between gap-3 text-ink-muted">
                <span>Subtotal</span>
                <span className="font-semibold text-ink">Rs. {order.pricing.subtotal.toFixed(2)}</span>
              </div>
              {Number(order.pricing.offerDiscountTotal ?? 0) > 0 && (
                <div className="flex items-start justify-between gap-3 text-brand">
                  <span className="min-w-0">{offerSummaryLabel(order.offer)}</span>
                  <span className="font-semibold">− Rs. {Number(order.pricing.offerDiscountTotal).toFixed(2)}</span>
                </div>
              )}
              {order.coupon && (Number(order.pricing.discountTotal) > 0 || order.coupon.freeDelivery) && (
                <div className="flex items-start justify-between gap-3 text-brand">
                  <span>Coupon ({order.coupon.code})</span>
                  <span className="font-semibold">
                    {order.coupon.freeDelivery && !Number(order.pricing.discountTotal)
                      ? "Free delivery"
                      : `− Rs. ${Number(order.pricing.discountTotal).toFixed(2)}`}
                  </span>
                </div>
              )}
              <div className="flex items-start justify-between gap-3 text-ink-muted">
                <span>Shipping</span>
                <span className={`font-semibold ${order.pricing.shippingFee === 0 ? "text-brand" : "text-ink"}`}>
                  {order.pricing.shippingFee === 0 ? "Free" : `Rs. ${order.pricing.shippingFee.toFixed(2)}`}
                </span>
              </div>
              {order.pricing.taxTotal > 0 && (
                <div className="flex items-start justify-between gap-3 text-ink-muted">
                  <span>Tax</span>
                  <span className="font-semibold text-ink">Rs. {order.pricing.taxTotal.toFixed(2)}</span>
                </div>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-base font-bold text-ink">Total</span>
              <span className="text-xl font-extrabold text-brand">
                Rs. {order.pricing.grandTotal.toFixed(2)}
              </span>
            </div>
            <p className="mt-3 text-xs text-ink-muted">
              {order.paymentMethod === "COD"
                ? "Cash on delivery"
                : order.paymentStatus === "PENDING"
                  ? "Online payment (Razorpay) — awaiting payment"
                  : "Paid online (Razorpay)"}
            </p>
          </section>

          {/* Shipment tracking */}
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-ink">Shipment tracking</h2>
            {shipment ? (
              <>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">Delivery partner</dt>
                    <dd className="text-right font-semibold text-ink">{shipment.carrier}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">Tracking / AWB</dt>
                    <dd className="break-all text-right font-semibold text-ink">
                      {shipment.trackingNumber}
                    </dd>
                  </div>
                  {shipment.estimatedDeliveryAt && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-ink-muted">Expected delivery</dt>
                      <dd className="text-right font-semibold text-ink">
                        {formatDate(shipment.estimatedDeliveryAt)}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink-muted">Status</dt>
                    <dd>
                      <ShipmentStatusBadge status={shipment.status} />
                    </dd>
                  </div>
                </dl>
                {shipment.trackingUrl ? (
                  <a
                    href={shipment.trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
                  >
                    <IconTruck className="h-4 w-4" />
                    Track shipment
                  </a>
                ) : (
                  <p className="mt-4 text-xs text-ink-muted">
                    A live tracking link will appear here once the courier shares it.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-ink-muted">
                Tracking details will appear here once your order ships.
              </p>
            )}
          </section>

          {/* Shipping address */}
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-ink">Shipping to</h2>
            {order.shippingAddress.label && (
              <p className="mt-2 text-sm font-bold text-ink">{order.shippingAddress.label}</p>
            )}
            <AddressLines address={order.shippingAddress} className="mt-1" />
          </section>

          {order.status === "PENDING_PAYMENT" && order.paymentMethod === "RAZORPAY" && payWindowOpen && (
            <PayNowControl order={order} showAmount showTimer={false} block onBusyChange={setPaying} />
          )}

          {canCancel && (
            <button
              type="button"
              disabled={paying}
              onClick={() => {
                setCancelError(null);
                setCancelOpen(true);
              }}
              className="w-full rounded-full border border-sale/30 px-5 py-2.5 text-sm font-semibold text-sale transition-colors hover:bg-sale/10 disabled:opacity-50"
            >
              Cancel order
            </button>
          )}

          <Link
            href="/profile"
            className="block text-center text-xs font-semibold text-ink-muted transition-colors hover:text-brand"
          >
            Back to my orders
          </Link>
        </div>
      </div>

      <CancelOrderDialog
        open={cancelOpen}
        orderNumber={order.orderNumber}
        isCancelling={cancelMutation.isPending}
        errorMessage={cancelError}
        onConfirm={(reason) => {
          setCancelError(null);
          cancelMutation.mutate(
            { orderNumber: order.orderNumber, reason },
            {
              onSuccess: () => setCancelOpen(false),
              onError: (err) =>
                setCancelError(
                  err instanceof ApiError ? err.message : "Couldn't cancel this order. Please try again."
                ),
            }
          );
        }}
        onCancel={() => {
          setCancelOpen(false);
          setCancelError(null);
        }}
      />
    </section>
  );
}
