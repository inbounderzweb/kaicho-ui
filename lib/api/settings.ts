import { apiFetch, type PublicReadOptions } from "./client";
import type { IndianState } from "./indianStates";

export interface StoreSettings {
  freeShippingThreshold: number;
  flatShippingFee: number;
  /** Off = every state is served; on = only `serviceableStates`. */
  restrictDeliveryToStates?: boolean;
  serviceableStates?: IndianState[];
  /** false = hide the struck-through MRP and % OFF labels. Absent = shown. */
  showMrp?: boolean;
  updatedAt: string;
}

export interface DeliveryAreasInput {
  restrictDeliveryToStates: boolean;
  serviceableStates: IndianState[];
}

export interface StoreSettingsFormInput {
  freeShippingThreshold: number;
  flatShippingFee: number;
}

// Storefront fallback — used until the public fetch resolves and if it ever
// fails, so the cart's "add ₹X more" nudge always has sane numbers. Kept in
// sync with the backend's STORE_SETTINGS_DEFAULTS.
export const DEFAULT_STORE_SETTINGS: StoreSettingsFormInput = {
  freeShippingThreshold: 499,
  flatShippingFee: 49,
};

// Admin: the full settings document. Wrapped as { settings } to match every
// other single-entity admin controller in the codebase.
export function fetchStoreSettings(): Promise<{ settings: StoreSettings }> {
  return apiFetch<{ settings: StoreSettings }>("/admin/settings", { method: "GET" });
}

export function updateStoreSettings(
  patch: Partial<StoreSettingsFormInput & DeliveryAreasInput & { showMrp: boolean }>
): Promise<{ settings: StoreSettings }> {
  return apiFetch<{ settings: StoreSettings }>("/admin/settings", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

// New-order email recipients. Admin-only and deliberately separate from
// StoreSettings, which the public storefront endpoint also returns.
export const MAX_ORDER_NOTIFICATION_CC_EMAILS = 10;

export interface OrderNotificationEmails {
  /** From the deployment config (ADMIN_NOTIFICATION_EMAIL); read-only here. */
  primaryEmails: string[];
  ccEmails: string[];
  updatedAt: string;
}

export function fetchOrderNotificationEmails(): Promise<{ emails: OrderNotificationEmails }> {
  return apiFetch<{ emails: OrderNotificationEmails }>("/admin/settings/notification-emails", { method: "GET" });
}

export function updateOrderNotificationEmails(ccEmails: string[]): Promise<{ emails: OrderNotificationEmails }> {
  return apiFetch<{ emails: OrderNotificationEmails }>("/admin/settings/notification-emails", {
    method: "PUT",
    body: JSON.stringify({ ccEmails }),
  });
}

// Public, unauthenticated — same shape, used by the storefront cart.
export function fetchPublicStoreSettings(
  opts?: PublicReadOptions
): Promise<{ settings: StoreSettings }> {
  return apiFetch<{ settings: StoreSettings }>("/settings", { method: "GET", ...opts });
}
