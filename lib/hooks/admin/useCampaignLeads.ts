"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  fetchCampaignLeads,
  fetchCampaignSummary,
  fetchCampaignFilterOptions,
  type CampaignLeadFilterParams,
  type CampaignLeadQueryParams,
  type CampaignIdentifiedFilter,
  type CampaignLeadSort,
} from "../../api/campaign";
import { campaignKeys } from "../query-keys";

export function useCampaignLeadList(params: CampaignLeadQueryParams) {
  return useQuery({
    queryKey: campaignKeys.list(params),
    queryFn: () => fetchCampaignLeads(params),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

export function useCampaignSummary(params: CampaignLeadFilterParams) {
  return useQuery({
    queryKey: campaignKeys.summary(params),
    queryFn: () => fetchCampaignSummary(params),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

export function useCampaignFilterOptions() {
  return useQuery({
    queryKey: campaignKeys.filters,
    queryFn: fetchCampaignFilterOptions,
    staleTime: 5 * 60_000,
  });
}

export interface CampaignLeadFiltersState {
  page: number;
  pageSize: number;
  search: string;
  source: string;
  medium: string;
  campaign: string;
  identified: CampaignIdentifiedFilter;
  dateFrom: string;
  dateTo: string;
  sort: CampaignLeadSort;
}

type Patch = Partial<Record<keyof CampaignLeadFiltersState, string | number | undefined>>;

// Same URL-state pattern as useInquiryFilters, so a filtered view can be
// bookmarked or shared with the marketing team.
export function useCampaignLeadFilters(): CampaignLeadFiltersState & {
  update: (patch: Patch, resetPage?: boolean) => void;
  clear: () => void;
} {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const state: CampaignLeadFiltersState = {
    page: Number(searchParams.get("page") ?? "1") || 1,
    pageSize: Number(searchParams.get("pageSize") ?? "20") || 20,
    search: searchParams.get("search") ?? "",
    source: searchParams.get("source") ?? "",
    medium: searchParams.get("medium") ?? "",
    campaign: searchParams.get("campaign") ?? "",
    identified: (searchParams.get("identified") as CampaignIdentifiedFilter) ?? "all",
    dateFrom: searchParams.get("dateFrom") ?? "",
    dateTo: searchParams.get("dateTo") ?? "",
    sort: (searchParams.get("sort") as CampaignLeadSort) ?? "newest",
  };

  function update(patch: Patch, resetPage = true) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || value === "" || value === "all") params.delete(key);
      else params.set(key, String(value));
    }
    if (resetPage) params.delete("page");
    const qs = params.toString();
    router.replace((qs ? `${pathname}?${qs}` : pathname) as Parameters<typeof router.replace>[0], {
      scroll: false,
    });
  }

  function clear() {
    router.replace(pathname as Parameters<typeof router.replace>[0], { scroll: false });
  }

  return { ...state, update, clear };
}
