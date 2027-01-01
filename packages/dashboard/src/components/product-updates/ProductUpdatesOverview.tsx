"use client";

import * as React from "react";
import {
  Archive,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Trash2,
  Loader2,
} from "lucide-react";
import { AsciiEmptyArt } from "@/components/ui/ascii-art";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/workspace-shell";
import { InfoTip } from "@/components/ui/info-tip";
import {
  productUpdateStateLabel,
  type ProductUpdate,
} from "./product-update-model";
import { ProductUpdateVisibilityToggle } from "./ProductUpdateVisibilityToggle";

export function ProductUpdatesOverview({
  updates,
  onNew,
  onDraftFromShipped,
  draftingFromShipped = false,
  onEdit,
  onSettings,
  onAction,
  onVisibilityChange,
  pendingActions,
  refreshing,
}: {
  updates: ProductUpdate[];
  onNew: () => void;
  onDraftFromShipped?: () => void;
  draftingFromShipped?: boolean;
  onEdit: (id: string) => void;
  onSettings: () => void;
  onAction: (
    update: ProductUpdate,
    action: "archive" | "restore" | "delete",
  ) => Promise<void>;
  onVisibilityChange: (update: ProductUpdate, enabled: boolean) => Promise<void>;
  pendingActions: Record<string, "archive" | "restore" | "delete" | "visibility">;
  refreshing: boolean;
}) {
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);

  if (!updates.length) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Changelog"
          title="Updates for your users"
          description="Publish concise “What’s new” announcements directly inside your product through the existing shared embed."
          meta={
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
              <span>Widget popup · Public Board Changelog · Subscriber email broadcasts</span>
              <InfoTip
                label="Explain Product Updates"
                title="Close the loop where users actually see it"
                description="Every published release note appears in your installed widget, updates your public board Changelog tab, and can email subscribed followers with 1-click unsubscribe."
                useCase="Auto-draft a changelog from recently closed bugs or let your coding agent publish via publish_product_update."
                agentPrompt="Use feedbacks-dev MCP to list closed feedback from this week and create a draft product update."
              />
            </span>
          }
          action={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={onSettings}>
                <Settings2 className="mr-2 h-4 w-4" />
                Display settings
              </Button>
              {onDraftFromShipped ? (
                <Button variant="outline" disabled={draftingFromShipped} onClick={onDraftFromShipped}>
                  {draftingFromShipped ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4 text-lapis" />}
                  Draft from shipped
                </Button>
              ) : null}
              <Button onClick={onNew}>
                <Plus className="mr-2 h-4 w-4" />
                Create first release note
              </Button>
            </div>
          }
        />
        <section className="border border-border bg-card p-6 shadow-[var(--shadow-card)] sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-lapis">
                Zero extra scripts
              </p>
              <h2 className="mt-2 font-display text-xl font-medium tracking-[-0.02em] text-foreground">
                Tell users what just improved
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Start with a title and short summary, or auto-draft straight from your recently closed feedback items.
                Publishing here updates your installed widget remotely with no snippet changes.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Button onClick={onNew}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create first release note
                </Button>
                {onDraftFromShipped ? (
                  <Button variant="outline" disabled={draftingFromShipped} onClick={onDraftFromShipped}>
                    {draftingFromShipped ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4 text-lapis" />}
                    Draft from shipped feedback
                  </Button>
                ) : null}
              </div>
            </div>
            <AsciiEmptyArt variant="updates" className="shrink-0 self-start" />
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Changelog"
        title="Updates for your users"
        description="Publish concise “What’s new” messages through the connected embed."
        meta={
          <span className="inline-flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono text-[11px]">Widget popup · Public Board Changelog · Subscriber emails</span>
            <InfoTip
              label="Explain Product Updates"
              title="One release note updates three surfaces"
              description="Publishing here updates your embedded What's New card, adds an entry to your Public Board Changelog tab, and lets you broadcast an email to subscribed users."
              useCase="Open any draft, click Send test email to me to preview the HTML, then publish with subscriber notifications checked."
              agentPrompt="Use feedbacks-dev MCP to draft a release note from our shipped signals and preview subscriber count."
            />
            {refreshing ? (
              <span className="inline-flex items-center gap-1.5" role="status">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Syncing latest changes
              </span>
            ) : null}
          </span>
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={onSettings}>
              <Settings2 className="mr-2 h-4 w-4" />
              Display settings
            </Button>
            {onDraftFromShipped ? (
              <Button variant="outline" disabled={draftingFromShipped} onClick={onDraftFromShipped}>
                {draftingFromShipped ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4 text-lapis" />}
                Draft from shipped
              </Button>
            ) : null}
            <Button onClick={onNew}>
              <Plus className="mr-2 h-4 w-4" />
              New release note
            </Button>
          </div>
        }
      />
      <div className="divide-y divide-border overflow-hidden border border-border bg-card shadow-[var(--shadow-card)]">
        {updates.map((update) => {
          const pending = pendingActions[update.id] || null;
          const rowBusy = Boolean(pending);
          const stateLabel = productUpdateStateLabel(update);
          return (
          <div
            key={update.id}
            aria-busy={rowBusy}
            data-pending-action={pending || undefined}
            className="flex min-h-20 flex-col gap-2 p-2 transition-[opacity,transform,background-color] duration-200 [transition-timing-function:var(--ease-out-quint)] data-[pending-action=delete]:scale-[0.995] data-[pending-action=delete]:bg-muted/25 data-[pending-action=delete]:opacity-55 sm:flex-row sm:items-center sm:p-3"
          >
            <button
              type="button"
              className="group flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 px-2.5 py-2 text-left transition-colors hover:bg-lapis-soft/45"
              onClick={() => onEdit(update.id)}
            >
              <div className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-lapis">
                    {update.version_label ? `${update.version_label} · ` : ""}
                    {update.title}
                  </span>
                  <Badge
                    variant={update.status === "published" && update.is_enabled ? "secondary" : "outline"}
                    className="font-mono text-[10px] uppercase"
                  >
                    {stateLabel}
                  </Badge>
                  <Pencil className="h-3 w-3 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-lapis" />
                </span>
                <span suppressHydrationWarning className="mt-1 block font-mono text-[11px] tabular-nums text-muted-foreground">
                  {update.published_at
                    ? new Date(update.published_at).toLocaleDateString()
                    : "Not published"}{" "}
                  · {update.metrics.impressions} views ·{" "}
                  {update.metrics.ctaClicks} CTA clicks ·{" "}
                  {update.metrics.dismissals} dismissals
                </span>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/45 transition-transform group-hover:translate-x-0.5 group-hover:text-lapis" />
            </button>
            <div className="flex shrink-0 flex-wrap justify-end gap-1 px-2 sm:px-0">
              {confirmDeleteId === update.id ? (
                <div className="flex items-center gap-1 border border-destructive/40 bg-destructive/5 p-1" role="alert">
                  <span className="px-1 text-xs font-medium text-destructive">Delete?</span>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={rowBusy}
                    onClick={async () => {
                      await onAction(update, "delete");
                      setConfirmDeleteId(null);
                    }}
                  >
                    {pending === "delete" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                    Confirm
                  </Button>
                  <Button size="sm" variant="ghost" disabled={rowBusy} onClick={() => setConfirmDeleteId(null)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <>
              <ProductUpdateVisibilityToggle
                compact
                enabled={update.is_enabled}
                pending={pending === "visibility"}
                disabled={rowBusy || update.status === "archived"}
                onChange={(enabled) => void onVisibilityChange(update, enabled)}
              />
              {update.status === "archived" ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={rowBusy}
                  aria-label={`Restore ${update.title}`}
                  onClick={() => void onAction(update, "restore")}
                >
                  {pending === "restore" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={rowBusy}
                  aria-label={`Archive ${update.title}`}
                  onClick={() => void onAction(update, "archive")}
                >
                  {pending === "archive" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                disabled={rowBusy}
                aria-label={`Delete ${update.title}`}
                onClick={() => setConfirmDeleteId(update.id)}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
                </>
              )}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}
