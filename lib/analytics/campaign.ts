import { hasAnalyticsConsent } from "./consent";
import { recordCampaignVisit, claimCampaignVisits, type CampaignUtm } from "../api/campaign";

const VISITOR_KEY = "kaicho-visitor-id";
const CLAIM_PENDING_KEY = "kaicho-campaign-claim-pending";
const SEEN_PREFIX = "kaicho-campaign-seen:";

// Mirrors the server's limits, so an over-long utm_content is shortened here
// instead of the whole visit being rejected.
const UTM_LIMITS = { source: 100, medium: 100, campaign: 150, term: 200, content: 200 } as const;

// Storage can be missing or throw (Safari private mode, blocked site data).
// Attribution is best-effort and must never break the page.
function storage(kind: "local" | "session"): Storage | null {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function readUtm(search: string): CampaignUtm | null {
  const params = new URLSearchParams(search);
  const utm: CampaignUtm = {};
  for (const key of Object.keys(UTM_LIMITS) as (keyof typeof UTM_LIMITS)[]) {
    const value = params.get(`utm_${key}`)?.trim();
    if (value) utm[key] = value.slice(0, UTM_LIMITS[key]);
  }
  return utm.source || utm.medium || utm.campaign ? utm : null;
}

function visitorIdFrom(local: Storage): string | null {
  const existing = local.getItem(VISITOR_KEY);
  if (existing) return existing;
  if (typeof crypto === "undefined" || typeof crypto.randomUUID !== "function") return null;
  const created = crypto.randomUUID();
  local.setItem(VISITOR_KEY, created);
  return created;
}

// The claim waits on this, so a login that lands while the visit is still
// being recorded doesn't claim before there's anything to claim.
let inFlight: Promise<unknown> = Promise.resolve();

export function captureCampaignVisit(location: Location, referrer: string): void {
  if (!hasAnalyticsConsent()) return;
  const utm = readUtm(location.search);
  if (!utm) return;
  const local = storage("local");
  if (!local) return;

  try {
    // A refresh or back-navigation onto the same tagged link is not a new
    // visit: once per campaign link per browser session. Marked before the
    // request so two quick re-renders can't both send it.
    const session = storage("session");
    const seenKey = SEEN_PREFIX + JSON.stringify(utm);
    if (session?.getItem(seenKey)) return;
    const visitorId = visitorIdFrom(local);
    if (!visitorId) return;
    session?.setItem(seenKey, "1");

    inFlight = recordCampaignVisit({ visitorId, utm, landingPath: location.pathname, referrer: referrer || undefined })
      .then(() => local.setItem(CLAIM_PENDING_KEY, "1"))
      .catch(() => session?.removeItem(seenKey));
  } catch {
    // Best-effort; see storage().
  }
}

// Links this browser's recorded campaign visits to the logged-in account.
// Cheap to call on every navigation: it only sends a request when a visit has
// been recorded since the last successful claim.
export async function claimPendingCampaignVisits(): Promise<void> {
  if (!hasAnalyticsConsent()) return;
  await inFlight;
  const local = storage("local");
  try {
    if (!local || local.getItem(CLAIM_PENDING_KEY) !== "1") return;
    const visitorId = local.getItem(VISITOR_KEY);
    if (visitorId) await claimCampaignVisits(visitorId);
    local.removeItem(CLAIM_PENDING_KEY);
  } catch {
    // Left pending, so the next navigation retries.
  }
}
