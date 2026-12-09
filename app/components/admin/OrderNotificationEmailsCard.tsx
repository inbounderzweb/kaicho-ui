"use client";

import { useState } from "react";
import { z } from "zod";
import { useOrderNotificationEmails, useUpdateOrderNotificationEmails } from "@/lib/hooks/admin/useOrderNotificationEmails";
import { ApiError } from "@/lib/api/ApiError";
import { MAX_ORDER_NOTIFICATION_CC_EMAILS } from "@/lib/api/settings";

const cardClass =
  "max-w-xl space-y-4 rounded-2xl border border-admin-border bg-admin-card p-5 dark:border-admin-border-dark dark:bg-admin-card-dark";
const inputClass =
  "min-w-0 flex-1 rounded-xl border bg-admin-surface px-3 py-2 text-sm outline-none focus:border-admin-primary-dark dark:bg-admin-surface-dark";
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-black/50 dark:text-white/50";

const emailFormat = z.string().email();
const normalize = (value: string) => value.trim().toLowerCase();

// The server's rules, checked here first so a mistake is pointed at before
// saving. The server still re-checks everything.
function problemWith(email: string, index: number, all: string[], primary: Set<string>): string | null {
  if (!email) return "Enter an email address";
  if (!emailFormat.safeParse(email).success) return "Not a valid email address";
  if (primary.has(email)) return "Already the primary admin address";
  if (all.indexOf(email) !== index) return "Listed more than once";
  return null;
}

// Extra inboxes that get a copy of every new-order email. Lives on its own
// admin-only endpoint, never in the shared store settings.
export default function OrderNotificationEmailsCard() {
  const { data, isLoading, isError, refetch } = useOrderNotificationEmails();

  if (isLoading) {
    return (
      <section className={cardClass}>
        <div className="h-24 animate-pulse rounded-xl bg-black/5 dark:bg-white/5" />
      </section>
    );
  }
  if (isError || !data) {
    return (
      <section className={`${cardClass} flex flex-col items-start gap-3`}>
        <p className="text-sm font-semibold">Couldn&apos;t load order notification emails.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="rounded-full bg-admin-primary px-4 py-1.5 text-xs font-semibold text-black hover:opacity-90"
        >
          Retry
        </button>
      </section>
    );
  }
  return <CcEmailsEditor saved={data.emails.ccEmails} primary={data.emails.primaryEmails} />;
}

function CcEmailsEditor({ saved, primary }: { saved: string[]; primary: string[] }) {
  const [emails, setEmails] = useState<string[]>(saved);
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const update = useUpdateOrderNotificationEmails();

  const primarySet = new Set(primary);
  const normalized = emails.map(normalize);
  const problems = normalized.map((email, index) => problemWith(email, index, normalized, primarySet));
  const invalid = problems.some(Boolean);
  const dirty = normalized.length !== saved.length || normalized.some((email, index) => email !== saved[index]);
  const atLimit = emails.length >= MAX_ORDER_NOTIFICATION_CC_EMAILS;
  const saveError =
    update.error instanceof ApiError ? update.error.message : update.isError ? "Couldn't save notification emails." : null;

  const add = () => {
    const email = normalize(draft);
    const problem = problemWith(email, normalized.length, [...normalized, email], primarySet);
    if (problem) {
      setDraftError(problem);
      return;
    }
    setEmails((current) => [...current, email]);
    setDraft("");
    setDraftError(null);
  };

  const save = () => {
    if (!dirty || invalid || update.isPending) return;
    setSavedFlash(false);
    update.mutate(normalized, {
      onSuccess: (res) => {
        setEmails(res.emails.ccEmails);
        setSavedFlash(true);
        setTimeout(() => setSavedFlash(false), 2500);
      },
    });
  };

  return (
    <section className={cardClass}>
      <div>
        <h2 className="text-sm font-bold">Order notification emails</h2>
        <p className="mt-0.5 text-xs text-black/50 dark:text-white/50">
          Every new order is emailed to the primary admin. Add up to {MAX_ORDER_NOTIFICATION_CC_EMAILS} more addresses
          to send each of them the same email. Customers&apos; order confirmations are not affected.
        </p>
      </div>

      <div>
        <p className={labelClass}>Primary admin</p>
        {primary.length ? (
          <ul className="space-y-0.5 text-sm">
            {primary.map((email) => (
              <li key={email}>{email}</li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            No primary address is configured on the server (ADMIN_NOTIFICATION_EMAIL). CC addresses below will still be
            notified.
          </p>
        )}
      </div>

      <div>
        <p className={labelClass}>
          CC addresses ({emails.length}/{MAX_ORDER_NOTIFICATION_CC_EMAILS})
        </p>
        {emails.length === 0 ? (
          <p className="text-xs text-black/50 dark:text-white/50">No CC addresses — only the primary admin is notified.</p>
        ) : (
          <ul className="space-y-2">
            {emails.map((email, index) => (
              <li key={index}>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmails((current) => current.map((value, i) => (i === index ? e.target.value : value)))}
                    aria-label={`CC email ${index + 1}`}
                    aria-invalid={Boolean(problems[index])}
                    className={`${inputClass} ${problems[index] ? "border-red-500" : "border-admin-border dark:border-admin-border-dark"}`}
                  />
                  <button
                    type="button"
                    onClick={() => setEmails((current) => current.filter((_, i) => i !== index))}
                    aria-label={`Remove ${email || `CC email ${index + 1}`}`}
                    className="shrink-0 rounded-full border border-admin-border px-3 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:border-admin-border-dark dark:text-red-400"
                  >
                    Remove
                  </button>
                </div>
                {problems[index] && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{problems[index]}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {!atLimit && (
        <div>
          <label htmlFor="new-cc-email" className={labelClass}>
            Add an address
          </label>
          <div className="flex gap-2">
            <input
              id="new-cc-email"
              type="email"
              value={draft}
              placeholder="name@example.com"
              onChange={(e) => {
                setDraft(e.target.value);
                setDraftError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              aria-invalid={Boolean(draftError)}
              className={`${inputClass} ${draftError ? "border-red-500" : "border-admin-border dark:border-admin-border-dark"}`}
            />
            <button
              type="button"
              onClick={add}
              disabled={!draft.trim()}
              className="shrink-0 rounded-full border border-admin-border px-4 text-xs font-semibold hover:bg-admin-primary/20 disabled:opacity-50 dark:border-admin-border-dark dark:hover:bg-admin-primary/10"
            >
              Add
            </button>
          </div>
          {draftError && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{draftError}</p>}
        </div>
      )}

      {saveError && (
        <p className="rounded-xl bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-400">{saveError}</p>
      )}
      {savedFlash && (
        <p role="status" className="rounded-xl bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          Notification emails saved.
        </p>
      )}

      <button
        type="button"
        onClick={save}
        disabled={!dirty || invalid || update.isPending}
        className="rounded-full bg-admin-primary px-5 py-2.5 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {update.isPending ? "Saving…" : "Save notification emails"}
      </button>
    </section>
  );
}
