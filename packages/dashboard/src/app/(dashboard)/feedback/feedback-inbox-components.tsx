"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bug,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Copy,
  DollarSign,
  ExternalLink,
  Flag,
  Globe,
  Image as ImageIcon,
  Inbox,
  Lightbulb,
  ListChecks,
  Loader2,
  Megaphone,
  MessageSquare,
  Rocket,
  Search,
  Smartphone,
  Smile,
  Star,
  Terminal,
  X,
} from "lucide-react";
import { SendTestFeedbackButton } from "@/components/send-test-feedback-button";
import { setPendingChangelogDraft } from "@/lib/console-context-bridge";
import { AsciiEmptyArt } from "@/components/ui/ascii-art";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RightDrawer } from "@/components/ui/right-drawer";
import { isFeedbackUnread } from "@/lib/feedback-read-state";
import {
  extractCustomFields,
  extractMobileContext,
  formatCustomFieldLabel,
  formatMrr,
  sanitizeTelemetryPayload,
} from "@/lib/signals-engine";
import type { Feedback, FeedbackStatus, FeedbackType } from "@/lib/types";
import {
  cn,
  formatRelativeTime,
  getStatusColor,
  statusConfig,
  truncate,
} from "@/lib/utils";

const typeIcons = {
  bug: Bug,
  idea: Lightbulb,
  praise: Smile,
  question: CircleHelp,
  other: MessageSquare,
};

export function FeedbackTypeIcon({
  type,
  className,
}: {
  type?: FeedbackType | string | null;
  className?: string;
}) {
  const Icon =
    typeIcons[(type || "other") as keyof typeof typeIcons] || MessageSquare;
  return <Icon className={cn("h-4 w-4", className)} />;
}

export function FeedbackFilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "segmented-item min-h-9 flex-shrink-0 snap-start px-2.5 text-xs md:min-h-7",
        active && "text-lapis",
      )}
    >
      {children}
    </button>
  );
}

export function FeedbackInboxRow({
  fb,
  selected,
  active,
  onToggle,
  onSelectActive,
  returnTo,
  tourTarget = false,
}: {
  fb: Feedback;
  selected: boolean;
  active: boolean;
  onToggle: () => void;
  onSelectActive?: () => void;
  returnTo: string;
  tourTarget?: boolean;
}) {
  const isUnread = isFeedbackUnread(fb);
  const source = getFeedbackSource(fb);
  const [firstLine, ...otherLines] = fb.message.split("\n").filter(Boolean);
  const preview = otherLines.join(" ");
  const mrrCents =
    fb.customer_mrr_cents ||
    (typeof fb.metadata?.customer_mrr_usd === "number"
      ? Math.round(fb.metadata.customer_mrr_usd * 100)
      : 0);
  const telemetry = fb.telemetry || sanitizeTelemetryPayload(fb.metadata?.telemetry);
  const mobileContext = extractMobileContext(fb.metadata);
  const customFields = extractCustomFields(fb.metadata);
  const customFieldCount = customFields ? Object.keys(customFields).length : 0;
  const errorCount =
    (telemetry?.consoleErrors?.length || 0) +
    (telemetry?.failedRequests?.length || 0);

  return (
    <div
      data-tour={tourTarget ? "inbox-first-item" : undefined}
      data-feedback-row-id={fb.id}
      onClick={() => onSelectActive?.()}
      className={cn(
        "group relative flex cursor-pointer items-start gap-3 border-b border-border/35 px-4 py-3 transition-colors last:border-b-0",
        active
          ? "bg-lapis-soft/65 border-l-[3px] border-l-lapis"
          : isUnread
            ? "bg-surface-selected/25 hover:bg-surface-selected/45"
            : "hover:bg-surface-raised/65",
        selected && "bg-surface-selected/60",
      )}
    >
      <label
        className="-m-2 flex h-11 w-11 shrink-0 cursor-pointer items-start justify-center pt-2"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="sr-only">Select feedback</span>
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          className="h-4 w-4 border accent-primary"
          aria-label="Select feedback"
        />
      </label>

      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <span
          aria-hidden="true"
          className={cn(
            "mt-2 h-2 w-2 shrink-0 transition-colors",
            isUnread ? "bg-live border border-ink" : "bg-transparent",
          )}
        />
        <FeedbackTypeIcon
          type={fb.type}
          className="mt-0.5 shrink-0 text-muted-foreground"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/feedback/${fb.id}?returnTo=${encodeURIComponent(returnTo)}`}
              onClick={(event) => {
                if (
                  onSelectActive &&
                  !event.metaKey &&
                  !event.ctrlKey &&
                  !event.shiftKey &&
                  window.matchMedia("(min-width: 1024px)").matches
                ) {
                  event.preventDefault();
                  onSelectActive();
                }
              }}
              className={cn(
                "text-[13px] leading-snug hover:underline",
                isUnread
                  ? "font-semibold text-foreground"
                  : "font-medium text-foreground/85 group-hover:text-foreground",
              )}
            >
              {isUnread && <span className="sr-only">Unread feedback: </span>}
              {truncate(firstLine || fb.message, 92)}
            </Link>
            {mrrCents > 0 && (
              <span className="shrink-0 border border-live/50 bg-live/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-live">
                {formatMrr(mrrCents)}/mo
              </span>
            )}
          </div>

          {preview && (
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {truncate(preview, 110)}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px]">
            <span
              className={cn(
                "flex items-center gap-1 font-semibold uppercase",
                getStatusColor(fb.status),
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5",
                  statusConfig[fb.status]?.dot || "bg-zinc-400",
                )}
              />
              {statusConfig[fb.status]?.label || fb.status}
            </span>
            <span className="text-muted-foreground/40">/</span>
            {errorCount > 0 && (
              <>
                <span className="inline-flex items-center gap-1 font-bold text-destructive">
                  <Terminal className="h-2.5 w-2.5" />
                  {errorCount} ERR
                </span>
                <span className="text-muted-foreground/40">/</span>
              </>
            )}
            {(fb.screenshot_path || fb.screenshot_url) && (
              <>
                <span className="inline-flex items-center gap-1 font-semibold text-lapis">
                  <ImageIcon className="h-2.5 w-2.5" />
                  IMG
                </span>
                <span className="text-muted-foreground/40">/</span>
              </>
            )}
            {mobileContext && (
              <>
                <span className="inline-flex items-center gap-1 font-semibold text-lapis">
                  <Smartphone className="h-2.5 w-2.5" />
                  {(mobileContext.platform || "mobile").toUpperCase()}
                  {mobileContext.device ? ` · ${truncate(mobileContext.device, 18)}` : ""}
                </span>
                <span className="text-muted-foreground/40">/</span>
              </>
            )}
            {customFieldCount > 0 && (
              <>
                <span className="inline-flex items-center gap-1 text-foreground/80">
                  <ListChecks className="h-2.5 w-2.5 text-lapis" />
                  {customFieldCount} {customFieldCount === 1 ? "FIELD" : "FIELDS"}
                </span>
                <span className="text-muted-foreground/40">/</span>
              </>
            )}
            {(fb.priority === "high" || fb.priority === "critical") && (
              <>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-bold uppercase",
                    fb.priority === "critical"
                      ? "text-destructive"
                      : "text-amber-700 dark:text-amber-400",
                  )}
                >
                  <Flag className="h-2.5 w-2.5" />
                  {fb.priority}
                </span>
                <span className="text-muted-foreground/40">/</span>
              </>
            )}
            <span className="uppercase text-muted-foreground">{source}</span>
            {fb.projects && (
              <>
                <span className="text-muted-foreground/40">/</span>
                <span className="max-w-[160px] truncate text-muted-foreground">{fb.projects.name}</span>
              </>
            )}
            {fb.tags && fb.tags.length > 0 && (
              <>
                <span className="text-muted-foreground/40">/</span>
                <span className="hidden flex-wrap items-center gap-1 sm:flex">
                  {fb.tags.slice(0, 2).map((tagValue) => (
                    <Badge
                      key={tagValue}
                      variant="outline"
                      className="h-4 px-1 text-[9px]"
                    >
                      {tagValue}
                    </Badge>
                  ))}
                </span>
              </>
            )}
            <span className="text-muted-foreground/40">/</span>
            <span className="text-muted-foreground" suppressHydrationWarning>
              {formatRelativeTime(fb.created_at)}
            </span>
          </div>
        </div>

        {fb.rating && (
          <div
            className="flex shrink-0 items-center gap-px self-start pt-1"
            aria-label={`Rating ${fb.rating} out of 5`}
          >
            <span className="sr-only">{fb.rating} out of 5</span>
            {Array.from({ length: 5 }, (_, index) => (
              <Star
                key={index}
                className={cn(
                  "h-2.5 w-2.5",
                  index < fb.rating!
                    ? "fill-amber-400 text-amber-400"
                    : "text-muted-foreground/20",
                )}
              />
            ))}
          </div>
        )}
        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 self-center text-muted-foreground/40 transition-transform group-hover:translate-x-0.5 group-hover:text-lapis" />
      </div>
    </div>
  );
}

export function FeedbackTriagePreviewPane({
  feedback,
  open,
  onClose,
  returnTo,
  copiedFixSpec,
  updatingStatus,
  onCopyFixSpec,
  onQuickStatus,
}: {
  feedback: Feedback | null;
  open: boolean;
  onClose: () => void;
  returnTo: string;
  copiedFixSpec: boolean;
  updatingStatus: boolean;
  onCopyFixSpec: (fb: Feedback) => void;
  onQuickStatus: (fb: Feedback, nextStatus: FeedbackStatus) => void;
}) {
  const router = useRouter();
  if (!feedback) return null;

  const telemetry =
    feedback.telemetry || sanitizeTelemetryPayload(feedback.metadata?.telemetry);
  const mobileContext = extractMobileContext(feedback.metadata);
  const customFields = extractCustomFields(feedback.metadata);
  const customFieldEntries = Object.entries(customFields || {});
  const consoleErrors = telemetry?.consoleErrors || [];
  const failedRequests = telemetry?.failedRequests || [];
  const breadcrumbs = telemetry?.breadcrumbs || [];
  const mrrCents =
    feedback.customer_mrr_cents ||
    (typeof feedback.metadata?.customer_mrr_usd === "number"
      ? Math.round(feedback.metadata.customer_mrr_usd * 100)
      : 0);
  const customerCompany =
    feedback.customer_company ||
    (typeof feedback.metadata?.customer_company === "string"
      ? feedback.metadata.customer_company
      : null);
  const customerPlan =
    feedback.customer_plan ||
    (typeof feedback.metadata?.customer_plan === "string"
      ? feedback.metadata.customer_plan
      : null);

  return (
    <RightDrawer
      open={open}
      onClose={onClose}
      size="md"
      drawerKind="triage"
      eyebrow={`TRIAGE // ${(feedback.type || "feedback").toUpperCase()}`}
      title={truncate(feedback.message.split("\n")[0] || feedback.message, 64)}
      headerAction={
        <Link
          href={`/feedback/${feedback.id}?returnTo=${encodeURIComponent(returnTo)}`}
          className="inline-flex h-8 shrink-0 items-center gap-1 border border-border bg-background px-2.5 font-mono text-[11px] font-medium text-foreground transition-colors hover:border-lapis/50 hover:bg-lapis-soft hover:text-lapis"
        >
          Full view
          <ExternalLink className="h-3 w-3" />
        </Link>
      }
      footer={
        <div className="w-full space-y-2.5">
          <span className="hidden font-mono text-[10px] text-muted-foreground sm:block">
            [j/k] move · [c] spec · [s] ship · [p] plan · [esc] close
          </span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              {feedback.status === "new" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={updatingStatus}
                  title="Mark reviewed (r)"
                  onClick={() => onQuickStatus(feedback, "reviewed")}
                  className="h-8 gap-1 px-2.5 font-mono text-[11px]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Review
                </Button>
              )}
              {feedback.status !== "closed" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={updatingStatus}
                  title="Ship & draft changelog note"
                  onClick={async () => {
                    const firstLine = feedback.message.split("\n")[0].trim();
                    setPendingChangelogDraft({
                      title: `Resolved: ${firstLine.slice(0, 80)}`,
                      summary: `We shipped an update addressing "${firstLine}". Thanks for reporting this!`,
                      highlights: [firstLine.slice(0, 110)],
                      sourceFeedbackIds: [feedback.id],
                    });
                    await Promise.resolve(onQuickStatus(feedback, "closed"));
                    onClose();
                    router.push(`/projects/${encodeURIComponent(feedback.project_id)}/release-notes/new`);
                  }}
                  className="h-8 gap-1 px-2.5 font-mono text-[11px]"
                >
                  <Megaphone className="h-3.5 w-3.5 text-lapis" />
                  Draft
                </Button>
              )}
              {feedback.status !== "closed" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={updatingStatus}
                  title="Mark shipped (s)"
                  onClick={() => onQuickStatus(feedback, "closed")}
                  className="h-8 gap-1 px-2.5 font-mono text-[11px]"
                >
                  {updatingStatus ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Rocket className="h-3.5 w-3.5 text-emerald-700 dark:text-live" />
                  )}
                  Ship
                </Button>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              variant="default"
              onClick={() => onCopyFixSpec(feedback)}
              className="h-8 shrink-0 gap-1.5 px-2.5 font-mono text-[11px]"
            >
              {copiedFixSpec ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied [c]
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Fix Spec [c]
                </>
              )}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Status & Customer MRR Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            {statusConfig[feedback.status]?.label || feedback.status}
          </Badge>
          {feedback.priority && (
            <Badge variant="secondary">{feedback.priority}</Badge>
          )}
          {customerCompany && (
            <span className="font-mono text-xs font-semibold text-foreground">
              {customerCompany}
            </span>
          )}
          {customerPlan && (
            <Badge variant="outline">{customerPlan}</Badge>
          )}
          {mrrCents > 0 && (
            <Badge className="gap-1 border-ink bg-live text-paper">
              <DollarSign className="h-3 w-3" />
              {formatMrr(mrrCents)}/mo
            </Badge>
          )}
        </div>

        {/* Full User Message */}
        <div className="border border-border bg-surface-soft p-4">
          <p className="whitespace-pre-wrap text-sm leading-6 text-foreground">
            {feedback.message}
          </p>
        </div>

        {/* Attached Screenshot Preview */}
        {(feedback.screenshot_path || feedback.screenshot_url) && (
          <div className="space-y-1.5 border border-border bg-surface-raised/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-lapis">
                <ImageIcon className="h-3 w-3" />
                Attached Screenshot
              </p>
              <Link
                href={`/feedback/${feedback.id}?returnTo=${encodeURIComponent(returnTo)}`}
                className="font-mono text-[10.5px] font-medium text-lapis hover:underline"
              >
                Inspect full size &rarr;
              </Link>
            </div>
            <Link
              href={`/feedback/${feedback.id}?returnTo=${encodeURIComponent(returnTo)}`}
              className="block overflow-hidden border border-border bg-background"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  feedback.screenshot_path
                    ? `/api/feedback/${encodeURIComponent(feedback.id)}/media/screenshot`
                    : feedback.screenshot_url || ""
                }
                alt="Attached user screenshot"
                loading="lazy"
                className="max-h-60 w-full object-contain"
              />
            </Link>
          </div>
        )}

        {/* Context Metadata */}
        <div className="space-y-1.5 border border-border bg-surface-raised/50 p-3 font-mono text-[11px] text-muted-foreground">
          {feedback.email && (
            <p className="truncate">
              <span className="font-semibold text-foreground">USER:</span>{" "}
              {feedback.email}
            </p>
          )}
          {feedback.url && (
            <p className="truncate">
              <span className="font-semibold text-foreground">PAGE:</span>{" "}
              {feedback.url}
            </p>
          )}
          <p suppressHydrationWarning>
            <span className="font-semibold text-foreground">TIME:</span>{" "}
            {formatRelativeTime(feedback.created_at)}
          </p>
        </div>

        {/* Mobile Telemetry & Custom Fields Cards */}
        {mobileContext && (
          <div className="space-y-1.5 border border-border bg-surface-raised p-3 font-mono text-[11px]">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-lapis">
              <Smartphone className="h-3 w-3" />
              Mobile Context ({(mobileContext.platform || "mobile").toUpperCase()})
            </p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              {mobileContext.device && (
                <p className="truncate">
                  <span className="text-muted-foreground">Device:</span>{" "}
                  <span className="font-semibold text-foreground">{mobileContext.device}</span>
                </p>
              )}
              {mobileContext.os_version && (
                <p className="truncate">
                  <span className="text-muted-foreground">OS:</span>{" "}
                  <span className="font-semibold text-foreground">{mobileContext.os_version}</span>
                </p>
              )}
              {(mobileContext.app_version || mobileContext.build_number) && (
                <p className="truncate">
                  <span className="text-muted-foreground">Build:</span>{" "}
                  <span className="font-semibold text-foreground">
                    {mobileContext.app_version ? `v${mobileContext.app_version}` : ""}
                    {mobileContext.build_number ? ` (${mobileContext.build_number})` : ""}
                  </span>
                </p>
              )}
              {mobileContext.screen && (
                <p className="truncate">
                  <span className="text-muted-foreground">Screen:</span>{" "}
                  <span className="font-semibold text-foreground">{mobileContext.screen}</span>
                </p>
              )}
            </div>
          </div>
        )}

        {customFieldEntries.length > 0 && (
          <div className="space-y-1.5 border border-border bg-surface-raised p-3 font-mono text-[11px]">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              <ListChecks className="h-3 w-3 text-lapis" />
              Custom Fields ({customFieldEntries.length})
            </p>
            <div className="space-y-1">
              {customFieldEntries.map(([key, value]) => (
                <div key={key} className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="shrink-0 text-muted-foreground">
                    {formatCustomFieldLabel(key)}:
                  </span>
                  <span className="truncate font-semibold text-foreground">
                    {typeof value === "boolean" ? (value ? "Yes" : "No") : value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Flight-Recorder Telemetry Readout */}
        <div className="space-y-2.5 border-t border-border pt-3">
          <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            <Terminal className="h-3 w-3 text-lapis" />
            Flight-Recorder Telemetry
          </p>

          {failedRequests.length > 0 && (
            <div className="space-y-1 border border-destructive/50 bg-destructive/5 p-3 font-mono text-[11px]">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
                <Globe className="h-3 w-3" />
                Failed HTTP ({failedRequests.length})
              </p>
              {failedRequests.slice(0, 5).map((req, idx) => (
                <div
                  key={`${req.timestamp}-${idx}`}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="truncate text-foreground">
                    <strong>{req.method}</strong> {req.path}
                  </span>
                  <span className="shrink-0 font-bold text-destructive">
                    HTTP {req.status || "ERR"}
                  </span>
                </div>
              ))}
            </div>
          )}

          {consoleErrors.length > 0 && (
            <div className="space-y-1 border border-destructive bg-destructive/5 p-3 font-mono text-[11px]">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-destructive">
                <AlertCircle className="h-3 w-3" />
                Console Errors ({consoleErrors.length})
              </p>
              {consoleErrors.slice(0, 5).map((err, idx) => (
                <p
                  key={`${err.timestamp}-${idx}`}
                  className="line-clamp-3 break-all text-foreground"
                >
                  {err.message}
                </p>
              ))}
            </div>
          )}

          {failedRequests.length === 0 && consoleErrors.length === 0 && (
            <p className="font-mono text-[11px] text-muted-foreground">
              {breadcrumbs.length > 0
                ? `${breadcrumbs.length} user breadcrumbs captured · 0 runtime errors.`
                : "No console or HTTP errors captured on this submission."}
            </p>
          )}
        </div>
      </div>
    </RightDrawer>
  );
}

function getFeedbackSource(feedback: Feedback) {
  const metadataSource =
    typeof feedback.metadata?.source === "string"
      ? feedback.metadata.source.toLowerCase()
      : "";
  const importedFrom =
    typeof feedback.metadata?.imported_from === "string"
      ? feedback.metadata.imported_from.toLowerCase()
      : "";
  const channel =
    typeof feedback.metadata?.channel === "string"
      ? feedback.metadata.channel.toLowerCase()
      : "";
  if (importedFrom === "canny") return "Canny import";
  if (importedFrom === "featurebase") return "Featurebase import";
  if (importedFrom === "github") return "GitHub import";
  if (importedFrom === "csv" || metadataSource === "import") return "CSV import";
  if (metadataSource === "capture_link") return "Capture link";
  if (metadataSource === "slack_command" || metadataSource === "slack_reaction") return "Slack";
  if (channel === "mobile") return "Mobile SDK";
  if (feedback.is_public) return "Public board";
  if (feedback.agent_name) return "Agent";
  if (metadataSource === "mcp") return "MCP";
  if (metadataSource === "api") return "API";
  return "Widget";
}

export function FeedbackInboxEmptyState({
  hasFilters,
  hasProjects,
  selectedProjectId,
  onClear,
  onTestFeedbackCreated,
}: {
  hasFilters: boolean;
  hasProjects: boolean;
  selectedProjectId?: string;
  onClear: () => void;
  onTestFeedbackCreated?: (created: { id: string }) => void;
}) {
  if (hasFilters) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Search className="h-10 w-10 text-muted-foreground/40" />
        <p className="mt-4 text-sm font-medium">No results found</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Try adjusting or clearing your filters.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4 h-10 gap-1.5 text-xs"
          onClick={onClear}
        >
          <X className="h-3 w-3" />
          Clear all filters
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <AsciiEmptyArt variant="inbox" />
      <p className="mt-4 text-sm font-medium">
        {hasProjects
          ? "Your inbox is ready for its first signal"
          : "No feedback path is installed yet"}
      </p>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
        {hasProjects
          ? "Send a 1-click sample HTTP 504 bug ($2,400/mo MRR + console trace) to preview triage and Agent Fix Specs immediately, verify your installed widget, or use Import above to bring over Canny/Featurebase CSVs."
          : "Create one project first. Then choose the form style, install the code, and send one test."}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {selectedProjectId ? (
          <SendTestFeedbackButton
            projectId={selectedProjectId}
            variant="default"
            onCreated={onTestFeedbackCreated}
          />
        ) : null}
        <Button asChild variant="outline" size="default" className="gap-1.5">
          <Link
            href={
              selectedProjectId
                ? `/projects/${selectedProjectId}/verify`
                : hasProjects
                  ? "/projects"
                  : "/projects/new"
            }
          >
            <Inbox className="h-3.5 w-3.5" />
            {selectedProjectId
              ? "Verify this project"
              : hasProjects
                ? "Open projects"
                : "Create project"}
          </Link>
        </Button>
      </div>
    </div>
  );
}
