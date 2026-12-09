"use client";

import Link from "next/link";
import {
  useCampaignLeadList,
  useCampaignSummary,
  useCampaignFilterOptions,
  useCampaignLeadFilters,
} from "@/lib/hooks/admin/useCampaignLeads";
import type { CampaignDeviceType, CampaignLeadFilterParams, CampaignLeadItem, CampaignLeadSort } from "@/lib/api/campaign";
import StatCard from "./StatCard";
import AdminPagination from "./AdminPagination";
import { IconSearch } from "../ui/icons";

const control =
  "rounded-xl border border-admin-border bg-admin-card px-3 py-2 text-sm outline-none focus:border-admin-primary-dark dark:border-admin-border-dark dark:bg-admin-card-dark";

const SORT_OPTIONS: { value: CampaignLeadSort; label: string }[] = [
  { value: "newest", label: "Newest first visit" },
  { value: "oldest", label: "Oldest first visit" },
  { value: "recent", label: "Most recent visit" },
  { value: "visits", label: "Most visits" },
];

const DEVICE_LABELS: Record<CampaignDeviceType, string> = {
  mobile: "Mobile",
  tablet: "Tablet",
  desktop: "Desktop",
  unknown: "—",
};

const number = new Intl.NumberFormat("en-IN");
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function share(part: number, whole: number): string {
  return whole ? `${Math.round((part / whole) * 100)}%` : "0%";
}

// A value set from the URL may not be among the loaded options yet (or ever,
// if the data was since removed); keep it selectable so the control shows it.
function withCurrent(values: string[] | undefined, current: string): string[] {
  const list = values ?? [];
  return current && !list.includes(current) ? [current, ...list] : list;
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-admin-primary/20 px-2 py-0.5 text-[11px] font-semibold text-black/70 dark:bg-admin-primary/10 dark:text-white/70">
      {children}
    </span>
  );
}

function CampaignLabel({ source, medium, campaign }: { source: string; medium: string; campaign: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium">{campaign || "(no campaign)"}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        <Chip>{source}</Chip>
        {medium && <Chip>{medium}</Chip>}
      </div>
    </div>
  );
}

function LeadIdentity({ lead }: { lead: CampaignLeadItem }) {
  if (!lead.user) {
    return (
      <div>
        <p className="font-medium text-black/60 dark:text-white/60">Anonymous visitor</p>
        <p className="font-mono text-[11px] text-black/40 dark:text-white/40">{lead.visitorId.slice(0, 8)}</p>
      </div>
    );
  }
  return (
    <div className="min-w-0">
      <Link href={`/admin/users/${lead.user.id}`} className="font-medium hover:underline">
        {lead.user.name}
      </Link>
      <p className="truncate text-xs text-black/55 dark:text-white/55">
        {[lead.user.phone, lead.user.email].filter(Boolean).join(" · ") || "—"}
      </p>
    </div>
  );
}

function CreativeDetail({ lead }: { lead: CampaignLeadItem }) {
  const parts = [lead.content && `content: ${lead.content}`, lead.term && `term: ${lead.term}`].filter(Boolean);
  if (!parts.length) return null;
  return <p className="mt-1 line-clamp-1 text-[11px] text-black/45 dark:text-white/45">{parts.join(" · ")}</p>;
}

function Conversion({ lead }: { lead: CampaignLeadItem }) {
  if (!lead.orders) return <span className="text-black/40 dark:text-white/40">—</span>;
  return (
    <span className="font-semibold tabular-nums">
      {number.format(lead.orders)} · {currency.format(lead.revenue)}
    </span>
  );
}

export default function CampaignLeadsClient() {
  const filters = useCampaignLeadFilters();
  const filterParams: CampaignLeadFilterParams = {
    search: filters.search || undefined,
    source: filters.source || undefined,
    medium: filters.medium || undefined,
    campaign: filters.campaign || undefined,
    identified: filters.identified,
    dateFrom: filters.dateFrom || undefined,
    dateTo: filters.dateTo || undefined,
  };
  const { data, isLoading, isError, refetch, isPlaceholderData } = useCampaignLeadList({
    ...filterParams,
    page: filters.page,
    pageSize: filters.pageSize,
    sort: filters.sort,
  });
  const { data: summary, isPlaceholderData: summaryStale } = useCampaignSummary(filterParams);
  const { data: options } = useCampaignFilterOptions();

  const items = data?.items ?? [];
  const totals = summary?.totals;
  const hasActiveFilters =
    filters.search ||
    filters.source ||
    filters.medium ||
    filters.campaign ||
    filters.identified !== "all" ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.sort !== "newest";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-bold sm:text-2xl">Campaign Leads</h1>
        <p className="mt-1 max-w-3xl text-sm text-black/55 dark:text-white/55">
          Visitors who arrived through UTM-tagged links (utm_source, utm_medium, utm_campaign). A visitor becomes a
          lead once they log in or sign up; customers are leads who placed a paid order after their campaign visit.
        </p>
      </div>

      {/* Summary cards — follow the filters below */}
      <div className={`grid grid-cols-2 gap-4 lg:grid-cols-5 ${summaryStale ? "opacity-60" : ""}`}>
        <StatCard label="Visitors" value={number.format(totals?.visitors ?? 0)} hint={`${number.format(totals?.visits ?? 0)} visits`} />
        <StatCard
          label="Identified Leads"
          value={number.format(totals?.leads ?? 0)}
          hint={`${share(totals?.leads ?? 0, totals?.visitors ?? 0)} of visitors`}
        />
        <StatCard
          label="Customers"
          value={number.format(totals?.customers ?? 0)}
          hint={`${share(totals?.customers ?? 0, totals?.leads ?? 0)} of leads`}
        />
        <StatCard label="Orders" value={number.format(totals?.orders ?? 0)} hint="After the campaign visit" />
        <StatCard label="Revenue" value={currency.format(totals?.revenue ?? 0)} hint="Paid orders, excl. cancelled" />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-admin-border bg-admin-card px-3 py-2 dark:border-admin-border-dark dark:bg-admin-card-dark">
          <IconSearch className="h-4 w-4 shrink-0 text-black/40 dark:text-white/40" />
          <input
            key={filters.search}
            defaultValue={filters.search}
            onKeyDown={(e) => {
              if (e.key === "Enter") filters.update({ search: (e.target as HTMLInputElement).value });
            }}
            placeholder="Search name, phone, email, campaign…"
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>

        <select value={filters.source} onChange={(e) => filters.update({ source: e.target.value })} className={control}>
          <option value="">All sources</option>
          {withCurrent(options?.sources, filters.source).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select value={filters.medium} onChange={(e) => filters.update({ medium: e.target.value })} className={control}>
          <option value="">All mediums</option>
          {withCurrent(options?.mediums, filters.medium).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select value={filters.campaign} onChange={(e) => filters.update({ campaign: e.target.value })} className={control}>
          <option value="">All campaigns</option>
          {withCurrent(options?.campaigns, filters.campaign).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select value={filters.identified} onChange={(e) => filters.update({ identified: e.target.value })} className={control}>
          <option value="all">All visitors</option>
          <option value="yes">Identified leads</option>
          <option value="no">Anonymous visitors</option>
        </select>

        <select value={filters.sort} onChange={(e) => filters.update({ sort: e.target.value }, false)} className={control}>
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-1 text-xs text-black/55 dark:text-white/55">
          From
          <input type="date" value={filters.dateFrom} onChange={(e) => filters.update({ dateFrom: e.target.value })} className={control} />
        </label>
        <label className="flex items-center gap-1 text-xs text-black/55 dark:text-white/55">
          To
          <input type="date" value={filters.dateTo} onChange={(e) => filters.update({ dateTo: e.target.value })} className={control} />
        </label>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => filters.clear()}
            className="rounded-full border border-admin-border px-3 py-2 text-xs font-semibold hover:bg-admin-primary/20 dark:border-admin-border-dark dark:hover:bg-admin-primary/10"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Per-campaign performance */}
      {summary && summary.campaigns.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-admin-border bg-admin-card dark:border-admin-border-dark dark:bg-admin-card-dark">
          <div className="border-b border-admin-border px-4 py-3 dark:border-admin-border-dark">
            <h2 className="text-sm font-semibold">Campaign performance</h2>
            <p className="text-xs text-black/50 dark:text-white/50">Select a campaign to see its leads.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-admin-border text-xs uppercase tracking-wider text-black/50 dark:border-admin-border-dark dark:text-white/50">
                  <th className="px-4 py-3 font-semibold">Campaign</th>
                  <th className="px-3 py-3 text-right font-semibold">Visitors</th>
                  <th className="px-3 py-3 text-right font-semibold">Leads</th>
                  <th className="px-3 py-3 text-right font-semibold">Customers</th>
                  <th className="px-3 py-3 text-right font-semibold">Orders</th>
                  <th className="px-4 py-3 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-border dark:divide-admin-border-dark">
                {summary.campaigns.map((row) => (
                  <tr key={`${row.source}|${row.medium}|${row.campaign}`}>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => filters.update({ source: row.source, medium: row.medium, campaign: row.campaign })}
                        className="text-left hover:underline"
                      >
                        <CampaignLabel source={row.source} medium={row.medium} campaign={row.campaign} />
                      </button>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{number.format(row.visitors)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {number.format(row.leads)}
                      <span className="ml-1 text-xs text-black/45 dark:text-white/45">({share(row.leads, row.visitors)})</span>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{number.format(row.customers)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{number.format(row.orders)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{currency.format(row.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Leads */}
      <div className="overflow-hidden rounded-2xl border border-admin-border bg-admin-card dark:border-admin-border-dark dark:bg-admin-card-dark">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-black/55 dark:text-white/55">Loading…</div>
        ) : isError ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold">Couldn&apos;t load campaign leads.</p>
            <button type="button" onClick={() => refetch()} className="mt-2 rounded-full bg-admin-primary px-4 py-1.5 text-xs font-semibold text-black">
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold">No campaign visitors found.</p>
            <p className="mx-auto mt-1 max-w-xl text-sm text-black/55 dark:text-white/55">
              {hasActiveFilters ? (
                "There are no campaign visitors matching your current filters."
              ) : (
                <>
                  Visitors who land on the site from a UTM-tagged link will appear here, for example{" "}
                  <span className="font-mono text-xs">?utm_source=meta&amp;utm_medium=cpm&amp;utm_campaign=promo</span>.
                </>
              )}
            </p>
          </div>
        ) : (
          <div className={isPlaceholderData ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-admin-border text-xs uppercase tracking-wider text-black/50 dark:border-admin-border-dark dark:text-white/50">
                    <th className="px-4 py-3 font-semibold">Lead</th>
                    <th className="px-3 py-3 font-semibold">Campaign</th>
                    <th className="px-3 py-3 font-semibold">Landing page</th>
                    <th className="px-3 py-3 font-semibold">Device</th>
                    <th className="px-3 py-3 text-right font-semibold">Visits</th>
                    <th className="px-3 py-3 font-semibold">First visit</th>
                    <th className="px-3 py-3 font-semibold">Last visit</th>
                    <th className="px-4 py-3 font-semibold">Orders</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-border dark:divide-admin-border-dark">
                  {items.map((lead) => (
                    <tr key={lead.id} className="align-top">
                      <td className="max-w-[220px] px-4 py-3">
                        <LeadIdentity lead={lead} />
                      </td>
                      <td className="max-w-[240px] px-3 py-3">
                        <CampaignLabel source={lead.source} medium={lead.medium} campaign={lead.campaign} />
                        <CreativeDetail lead={lead} />
                      </td>
                      <td className="max-w-[200px] px-3 py-3">
                        <p className="truncate font-mono text-xs">{lead.landingPath}</p>
                        {lead.referrerHost && (
                          <p className="truncate text-[11px] text-black/45 dark:text-white/45">via {lead.referrerHost}</p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-black/70 dark:text-white/70">{DEVICE_LABELS[lead.deviceType]}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{number.format(lead.visits)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-black/55 dark:text-white/55">{fmtDateTime(lead.firstVisitAt)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-black/55 dark:text-white/55">{fmtDateTime(lead.lastVisitAt)}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Conversion lead={lead} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-admin-border lg:hidden dark:divide-admin-border-dark">
              {items.map((lead) => (
                <div key={lead.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <LeadIdentity lead={lead} />
                    <Conversion lead={lead} />
                  </div>
                  <CampaignLabel source={lead.source} medium={lead.medium} campaign={lead.campaign} />
                  <CreativeDetail lead={lead} />
                  <p className="text-xs text-black/50 dark:text-white/50">
                    <span className="font-mono">{lead.landingPath}</span> · {DEVICE_LABELS[lead.deviceType]} ·{" "}
                    {number.format(lead.visits)} {lead.visits === 1 ? "visit" : "visits"} · {fmtDateTime(lead.firstVisitAt)}
                  </p>
                </div>
              ))}
            </div>

            <AdminPagination
              page={filters.page}
              pageSize={filters.pageSize}
              total={data?.total ?? 0}
              itemLabel="leads"
              onPageChange={(p) => filters.update({ page: p }, false)}
              onPageSizeChange={(s) => filters.update({ pageSize: s })}
            />
          </div>
        )}
      </div>
    </div>
  );
}
