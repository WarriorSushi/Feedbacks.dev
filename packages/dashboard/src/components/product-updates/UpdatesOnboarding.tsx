"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { generateInstallSnippets } from "@feedbacks/shared";
import { ArrowRight, Bot, CheckCircle2, Code2, Copy, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/workspace-shell";
import { InfoTip } from "@/components/ui/info-tip";
import { toast } from "@/hooks/use-toast";

type ModuleState = { feedback: boolean; updates: boolean };
type EmbedState = "not_detected" | "connected" | "stale";
type Choice = "updates" | "feedback" | "both";
type Method = "AI assistant" | "Script tag" | "React" | "Vue";

const choiceModules: Record<Choice, ModuleState> = {
  updates: { feedback: false, updates: true },
  feedback: { feedback: true, updates: false },
  both: { feedback: true, updates: true },
};

export function UpdatesOnboarding({
  projectId,
  projectKey,
  modules,
  embedState,
  onRefresh,
  onDraftNow,
}: {
  projectId: string;
  projectKey: string;
  modules: ModuleState;
  embedState: EmbedState;
  onRefresh: () => Promise<void>;
  onDraftNow?: () => void;
}) {
  const router = useRouter();
  // Default to "both" whenever feedback collection is already enabled so turning on
  // release notes never silently disables the user's live feedback widget.
  const [choice, setChoice] = React.useState<Choice>(
    modules.feedback ? "both" : "updates",
  );
  const [method, setMethod] = React.useState<Method>("AI assistant");
  const [saving, setSaving] = React.useState(false);
  const [polling, setPolling] = React.useState(false);
  const [currentEmbedState, setCurrentEmbedState] = React.useState(embedState);

  const record = React.useCallback(
    (event: string) => {
      void fetch(`/api/projects/${projectId}/activation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event }),
      }).catch(() => undefined);
    },
    [projectId],
  );

  React.useEffect(() => {
    record("updates_setup_started");
  }, [record]);
  React.useEffect(() => {
    setCurrentEmbedState(embedState);
  }, [embedState]);
  React.useEffect(() => {
    if (currentEmbedState === "connected") record("updates_embed_verified");
  }, [currentEmbedState, record]);
  React.useEffect(() => {
    if (currentEmbedState === "connected" && modules.updates)
      router.replace(`/projects/${projectId}/updates/new`);
  }, [currentEmbedState, modules.updates, projectId, router]);

  const checkConnection = React.useCallback(async () => {
    try {
      const response = await fetch(`/api/projects/${projectId}/embed-status`, {
        cache: "no-store",
      });
      const data = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(data?.error || "Unable to check the embed connection.");
      const nextState = data?.state as EmbedState;
      if (["not_detected", "connected", "stale"].includes(nextState))
        setCurrentEmbedState(nextState);
      return nextState === "connected";
    } catch (error) {
      toast({
        title: "Could not check the connection",
        description: error instanceof Error ? error.message : "Try again.",
        variant: "destructive",
      });
      return false;
    }
  }, [projectId]);

  React.useEffect(() => {
    if (!modules.updates || currentEmbedState === "connected") return;
    let attempts = 0;
    let cancelled = false;
    let timer: number | null = null;
    const poll = async () => {
      if (cancelled || attempts >= 6) {
        setPolling(false);
        return;
      }
      attempts += 1;
      setPolling(true);
      const connected = await checkConnection();
      if (!cancelled && !connected && attempts < 6)
        timer = window.setTimeout(poll, 10_000);
      else if (!cancelled) setPolling(false);
    };
    timer = window.setTimeout(poll, 10_000);
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [checkConnection, currentEmbedState, modules.updates]);

  const saveModules = async (next: ModuleState): Promise<boolean> => {
    setSaving(true);
    try {
      const response = await fetch(`/api/projects/${projectId}/modules`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(data?.error || "Unable to update products.");
      await onRefresh();
      return true;
    } catch (error) {
      toast({
        title: "Could not save product choice",
        description: error instanceof Error ? error.message : "Try again.",
        variant: "destructive",
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const activate = async () => {
    if (await saveModules({ ...modules, updates: true }))
      record("updates_activated");
  };
  const startSetup = async () => {
    if (!(await saveModules(choiceModules[choice]))) return;
    if (choice === "feedback") router.push(`/projects/${projectId}/install`);
  };

  if (currentEmbedState === "connected" && !modules.updates) {
    return (
      <ConnectionState
        title="Your shared embed is connected"
        description="Turn on product updates for users remotely. Your existing installation does not need a code change."
        action="Activate updates for users"
        onAction={activate}
        busy={saving}
      />
    );
  }

  if (modules.updates && currentEmbedState === "connected") return null;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        eyebrow="Updates for your users"
        title="Show what changed inside your product"
        description='Publish a focused "What&#39;s new" popup for your users. This is where you announce improvements to your product, not changes to the feedbacks.dev website.'
        meta={
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <span>Runs on the same 20 KB widget script · Syncs to Public Changelog + Subscriber Emails</span>
            <InfoTip
              label="How Product Updates work"
              title="Zero second script tag required"
              description="Product Updates piggyback on your existing feedbacks.dev widget and also populate the Changelog tab on your public board (/p/your-slug) plus optional Pro subscriber email broadcasts."
              useCase="Choose Collect + close the loop below so one 1-line snippet powers feedback capture, telemetry, and What's New popups."
              agentPrompt="Enable product updates on my project and draft our first release note via feedbacks-dev MCP."
            />
          </span>
        }
      />

      <section className="space-y-5 rounded-lg border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
        <Step title="Choose what the shared embed should do" />
        <div className="grid gap-3 sm:grid-cols-3">
          <ChoiceButton
            active={choice === "updates"}
            title="Show updates only"
            description="Announce improvements without a feedback launcher."
            onClick={() => setChoice("updates")}
          />
          <ChoiceButton
            active={choice === "feedback"}
            title="Collect feedback only"
            description="Listen to users without publishing announcements."
            onClick={() => setChoice("feedback")}
          />
          <ChoiceButton
            active={choice === "both"}
            recommended
            title="Collect + close the loop"
            description="Use one embed for both user experiences."
            onClick={() => setChoice("both")}
          />
        </div>
        <Button onClick={() => void startSetup()} disabled={saving}>
          {saving
            ? "Saving…"
            : choice === "feedback"
              ? "Continue to install"
              : "Set up updates for users"}
        </Button>
      </section>

      {modules.updates && (
        <section className="space-y-5 rounded-lg border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-lapis">
              ONE SHARED EMBED
            </p>
            <Step title="Already installed the feedbacks.dev widget? No second script needed." />
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              {polling
                ? "Checking for your shared embed for up to one minute..."
                : currentEmbedState === "stale"
                  ? "Your last embed ping is stale. Load any page where the widget is installed, then check connection."
                  : "Release notes run through the exact same script you installed in Install & SDKs. Load your app once so we can confirm the connection."}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <Button
                variant="default"
                onClick={() => void checkConnection()}
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Check connection
              </Button>
              <Button variant="outline" asChild>
                <Link href={`/projects/${projectId}/install`}>
                  Open Install &amp; SDKs
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
              {onDraftNow ? (
                <Button variant="ghost" onClick={onDraftNow}>
                  Draft first release note now
                </Button>
              ) : null}
            </div>
          </div>

          <details className="border-t border-border pt-4">
            <summary className="cursor-pointer select-none font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground transition-colors hover:text-foreground">
              Haven&apos;t installed the shared embed yet? Show one-line snippet
            </summary>
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Installation method">
                {(["AI assistant", "Script tag", "React", "Vue"] as Method[]).map(
                  (item) => (
                    <Button
                      key={item}
                      variant={method === item ? "secondary" : "outline"}
                      size="sm"
                      aria-pressed={method === item}
                      onClick={() => {
                        setMethod(item);
                        record("updates_install_method_selected");
                      }}
                    >
                      {item === "AI assistant" && (
                        <Bot className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      {item}
                    </Button>
                  ),
                )}
              </div>
              <InstallInstructions
                method={method}
                projectKey={projectKey}
                choice={choice}
              />
            </div>
          </details>
        </section>
      )}
    </div>
  );
}

function ConnectionState({
  title,
  description,
  action,
  onAction,
  busy,
}: {
  title: string;
  description: string;
  action: string;
  onAction: () => void;
  busy: boolean;
}) {
  return (
    <Card className="mx-auto max-w-2xl">
      <CardContent className="p-6">
        <CheckCircle2 className="h-6 w-6 text-primary" />
        <h2 className="mt-4 text-xl font-semibold">{title}</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
          {description}
        </p>
        <Button className="mt-5" onClick={onAction} disabled={busy}>
          {busy ? "Activating…" : action}
        </Button>
      </CardContent>
    </Card>
  );
}

function Step({ title }: { title: string }) {
  return <h3 className="font-semibold">{title}</h3>;
}
function ChoiceButton({
  active,
  title,
  description,
  recommended = false,
  onClick,
}: {
  active: boolean;
  title: string;
  description: string;
  recommended?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`group relative flex min-h-28 cursor-pointer flex-col justify-between border p-4 text-left transition-all active:scale-[0.99] ${
        active
          ? "border-lapis bg-lapis-soft/65 ring-1 ring-lapis/25"
          : "border-border bg-background hover:border-lapis/55 hover:bg-lapis-soft/30"
      }`}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-foreground">{title}</span>
          {recommended ? (
            <span className="border border-lapis/35 bg-lapis-soft px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wide text-lapis">
              Best
            </span>
          ) : null}
        </div>
        <span
          aria-hidden="true"
          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
            active
              ? "border-primary bg-primary text-primary-foreground"
              : "border-muted-foreground/45 bg-background group-hover:border-lapis/70"
          }`}
        >
          {active ? <span className="h-1.5 w-1.5 rounded-full bg-[#FAF9F5]" /> : null}
        </span>
      </div>
      <span className="mt-2 block text-xs leading-5 text-muted-foreground">
        {description}
      </span>
    </button>
  );
}

function InstallInstructions({
  method,
  projectKey,
  choice,
}: {
  method: Method;
  projectKey: string;
  choice: Choice;
}) {
  const origin =
    typeof window === "undefined" ? undefined : window.location.origin;
  const snippets = generateInstallSnippets({ projectKey, appOrigin: origin });
  const snippet =
    method === "Script tag"
      ? snippets.find((item) => item.label === "Website")
      : snippets.find((item) => item.label === method);
  const websiteSnippet =
    snippets.find((item) => item.label === "Website")?.code || "";
  const productLabel =
    choice === "both"
      ? "feedback collection and user-facing product updates"
      : choice === "updates"
        ? "user-facing product updates only"
        : "feedback collection only";
  const prompt = `Install the feedbacks.dev embed in this app. Use the browser-safe project key ${projectKey}. Enable ${productLabel}. Place the embed in the app shell so it loads once, preserve the existing design and dependencies, and do not add any private server key. Use this verified browser embed as the source of truth:\n\n${websiteSnippet}\n\nAfter installing, load a page and confirm the embed is detected in feedbacks.dev.`;
  const content = method === "AI assistant" ? prompt : snippet?.code || "";
  return (
    <CodeSample
      title={
        method === "AI assistant"
          ? "Give this to your AI coding assistant"
          : `${method} instructions`
      }
      content={content}
    />
  );
}

function CodeSample({ title, content }: { title: string; content: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      toast({ title: "Copied to clipboard" });
    } catch {
      toast({
        title: "Clipboard access was blocked",
        description: "Select the text in the code block and copy it manually.",
        variant: "destructive",
      });
    }
  };
  return (
    <div className="rounded-md border">
      <div className="flex items-center justify-between gap-3 border-b px-3 py-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Code2 className="h-4 w-4" />
          {title}
        </span>
        <Button size="sm" variant="ghost" onClick={() => void copy()}>
          <Copy className="mr-1.5 h-3.5 w-3.5" />
          Copy
        </Button>
      </div>
      <pre className="max-h-72 overflow-auto whitespace-pre-wrap p-3 text-xs leading-5">
        <code>{content}</code>
      </pre>
    </div>
  );
}
