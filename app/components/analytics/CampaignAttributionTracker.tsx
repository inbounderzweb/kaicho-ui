"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { captureCampaignVisit, claimPendingCampaignVisits } from "@/lib/analytics/campaign";

// Records UTM-tagged landings for the admin Campaign Leads module and, once a
// customer is logged in, links this browser's campaign visits to their
// account. Reads window.location rather than useSearchParams so the root
// layout doesn't need a Suspense boundary. Renders nothing.
export default function CampaignAttributionTracker() {
  const pathname = usePathname();
  const { data: user } = useCurrentUser();
  // An admin opening a tagged link to test it must not become a "lead".
  const customerId = user && user.role !== "admin" ? user.id : null;

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    captureCampaignVisit(window.location, document.referrer);
  }, [pathname]);

  useEffect(() => {
    if (customerId) void claimPendingCampaignVisits();
  }, [customerId, pathname]);

  return null;
}
