import { apiFetch } from "./client";
import type { PageParams, Paginated } from "./admin";

export type CampaignDeviceType = "mobile" | "tablet" | "desktop" | "unknown";
export type CampaignLeadSort = "newest" | "oldest" | "recent" | "visits";
export type CampaignIdentifiedFilter = "all" | "yes" | "no";

export interface CampaignUtm {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
}

export interface CampaignLeadItem {
  id: string;
  visitorId: string;
  user: { id: string; name: string; phone: string | null; email: string | null } | null;
  source: string;
  medium: string;
  campaign: string;
  term: string;
  content: string;
  landingPath: string;
  referrerHost: string;
  deviceType: CampaignDeviceType;
  visits: number;
  firstVisitAt: string;
  lastVisitAt: string;
  orders: number;
  revenue: number;
}

export interface CampaignPerformance {
  visitors: number;
  visits: number;
  leads: number;
  customers: number;
  orders: number;
  revenue: number;
}

export interface CampaignSummary {
  totals: CampaignPerformance;
  campaigns: (CampaignPerformance & { source: string; medium: string; campaign: string })[];
}

export interface CampaignFilterOptions {
  sources: string[];
  mediums: string[];
  campaigns: string[];
}

export interface CampaignLeadFilterParams {
  search?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  identified?: CampaignIdentifiedFilter;
  dateFrom?: string;
  dateTo?: string;
}

export interface CampaignLeadQueryParams extends PageParams, CampaignLeadFilterParams {
  sort?: CampaignLeadSort;
}

function filterQuery(params: CampaignLeadFilterParams, qs = new URLSearchParams()): URLSearchParams {
  if (params.search) qs.set("search", params.search);
  if (params.source) qs.set("source", params.source);
  if (params.medium) qs.set("medium", params.medium);
  if (params.campaign) qs.set("campaign", params.campaign);
  if (params.identified && params.identified !== "all") qs.set("identified", params.identified);
  if (params.dateFrom) qs.set("dateFrom", params.dateFrom);
  if (params.dateTo) qs.set("dateTo", params.dateTo);
  return qs;
}

export function fetchCampaignLeads(params: CampaignLeadQueryParams = {}): Promise<Paginated<CampaignLeadItem>> {
  const qs = filterQuery(params);
  qs.set("page", String(params.page ?? 1));
  qs.set("pageSize", String(params.pageSize ?? 20));
  if (params.sort) qs.set("sort", params.sort);
  return apiFetch<Paginated<CampaignLeadItem>>(`/admin/campaign-leads?${qs}`, { method: "GET" });
}

export function fetchCampaignSummary(params: CampaignLeadFilterParams = {}): Promise<CampaignSummary> {
  const qs = filterQuery(params).toString();
  return apiFetch<CampaignSummary>(`/admin/campaign-leads/summary${qs ? `?${qs}` : ""}`, { method: "GET" });
}

export function fetchCampaignFilterOptions(): Promise<CampaignFilterOptions> {
  return apiFetch<CampaignFilterOptions>("/admin/campaign-leads/filters", { method: "GET" });
}

export function recordCampaignVisit(input: {
  visitorId: string;
  utm: CampaignUtm;
  landingPath: string;
  referrer?: string;
}): Promise<{ recorded: boolean }> {
  return apiFetch<{ recorded: boolean }>("/campaign/visits", { method: "POST", body: JSON.stringify(input) });
}

export function claimCampaignVisits(visitorId: string): Promise<{ claimed: number }> {
  return apiFetch<{ claimed: number }>("/campaign/visits/claim", { method: "POST", body: JSON.stringify({ visitorId }) });
}
