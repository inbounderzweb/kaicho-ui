import { create } from "zustand";

// The Orders menu badge. useAdminOrderNotifications (one per AdminShell, the
// owner of the socket and the durable feed) publishes here, so the nav — which
// renders twice, sidebar and mobile drawer — can show the count without
// opening a second connection. Same unread state as the bell: an order stops
// being "new" for an admin once they open Orders or the bell.
interface AdminOrderBadgeState {
  newOrders: number;
  // True once the first feed has loaded, so "opened Orders" isn't acted on
  // before there is anything to acknowledge.
  ready: boolean;
  markOrdersSeen: () => void;
}

export const useAdminOrderBadgeStore = create<AdminOrderBadgeState>(() => ({
  newOrders: 0,
  ready: false,
  markOrdersSeen: () => {},
}));
