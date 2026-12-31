import type {
  FeedbacksIdentifyPayload,
  WidgetBreadcrumbEntry,
  WidgetConsoleErrorEntry,
  WidgetFailedRequestEntry,
  WidgetTelemetryPayload,
} from '@feedbacks/shared';

const MAX_ERRORS = 12;
const MAX_REQUESTS = 10;
const MAX_BREADCRUMBS = 10;

interface FlightRecorderState {
  installed: boolean;
  consoleErrors: WidgetConsoleErrorEntry[];
  failedRequests: WidgetFailedRequestEntry[];
  breadcrumbs: WidgetBreadcrumbEntry[];
  customer: FeedbacksIdentifyPayload | null;
  appVersion?: string;
}

const STATE_KEY = '__fbFR__';

function getState(): FlightRecorderState {
  const win = window as unknown as Record<string, FlightRecorderState | undefined>;
  if (!win[STATE_KEY]) {
    win[STATE_KEY] = {
      installed: false,
      consoleErrors: [],
      failedRequests: [],
      breadcrumbs: [],
      customer: null,
    };
  }
  return win[STATE_KEY]!;
}

const d = () => new Date().toISOString();

function pushRing<T>(arr: T[], item: T, max: number): void {
  arr.push(item);
  if (arr.length > max) arr.splice(0, arr.length - max);
}

function safePath(raw: string): string {
  try {
    return new URL(raw, window.location.href).pathname.slice(0, 180);
  } catch {
    return raw.split('?')[0].split('#')[0].slice(0, 180);
  }
}

function safeSerializeArg(v: unknown): string {
  if (v instanceof Error) return v.message;
  if (typeof v === 'string' || v == null || typeof v !== 'object') return String(v);
  if (typeof Element !== 'undefined' && v instanceof Element) return `<${v.tagName.toLowerCase()}>`;
  if (Array.isArray(v)) return `[Array(${v.length})]`;
  const r = v as Record<string, unknown>;
  if (typeof r.message === 'string') return r.message;
  try { return `{${Object.keys(r).slice(0, 6).join(',')}}`; } catch { return '[Object]'; }
}

function scrubSecrets(msg: string): string {
  return msg
    .replace(/Bearer\s+[\w.-]+/gi, 'Bearer [redacted]')
    .replace(/fb_live_[\w-]+/g, '[redacted]')
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[jwt]')
    .replace(/("(?:password|token|secret|api_?key|authorization)"\s*:\s*")[^"]+"/gi, '$1[redacted]"')
    .replace(/([?&](?:token|key|secret|auth|password|api_key)=)[^&\s]+/gi, '$1[redacted]')
    .slice(0, 260);
}

function isWidgetEndpoint(url: string): boolean {
  try {
    const parsed = new URL(url, window.location.href);
    const p = parsed.pathname;
    if (p.startsWith('/api/widget/') || p === '/widget/capture.mjs') return true;
    return p === '/api/feedback' && /(^|\.)feedbacks\.dev$|^localhost$|^127\.0\.0\.1$/i.test(parsed.hostname);
  } catch {
    return url.includes('/api/widget/') || url.includes('/widget/capture.mjs');
  }
}

export function installFlightRecorder(appVersion?: string): void {
  if (typeof window === 'undefined') return;
  const state = getState();
  if (appVersion) state.appVersion = appVersion.slice(0, 64);
  if (state.installed) return;
  state.installed = true;

  const pushErr = (level: 'error' | 'unhandledrejection', msg: string, source?: string) => {
    const clean = scrubSecrets(msg);
    if (clean && !clean.includes('[feedbacks.dev]')) {
      pushRing(state.consoleErrors, { level, message: clean, ...(source ? { source } : {}), timestamp: d() }, MAX_ERRORS);
    }
  };
  const pushReq = (method: string, url: string, status: number, started: number) => {
    if (!isWidgetEndpoint(url)) {
      pushRing(state.failedRequests, { method: method.slice(0, 10), path: safePath(url), status, durationMs: Date.now() - started, timestamp: d() }, MAX_REQUESTS);
    }
  };
  const pushNav = () => {
    const path = safePath(window.location.href);
    const last = state.breadcrumbs[state.breadcrumbs.length - 1];
    if (last && last.type === 'navigation' && last.label === path) return;
    pushRing(state.breadcrumbs, { type: 'navigation', label: path, timestamp: d() }, MAX_BREADCRUMBS);
  };

  // 1) Console error hook (non-intrusive, secret-scrubbed, bounded shallow serialization)
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    try {
      const msg = args.slice(0, 5).map(safeSerializeArg).join(' ').slice(0, 320);
      pushErr('error', msg);
    } catch { /* ignore */ }
    return origError.apply(console, args);
  };

  // 2) Uncaught runtime errors & unhandled rejections
  window.addEventListener('error', (e: ErrorEvent) => {
    pushErr('error', e.message || e.error?.message || 'Script error', e.filename ? safePath(e.filename) : undefined);
  });

  window.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => {
    const r = e.reason;
    pushErr('unhandledrejection', r instanceof Error ? r.message : String(r || 'Unhandled rejection'));
  });

  // 3) Failed fetch ring buffer (status >= 400 or network error; pathname only, no query/headers/body)
  if (typeof window.fetch === 'function') {
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const m = (init?.method || (typeof input !== 'string' && !(input instanceof URL) ? input.method : 'GET') || 'GET').toUpperCase();
      const s = Date.now();
      try {
        const res = await origFetch(input, init);
        if (res.status >= 400) pushReq(m, u, res.status, s);
        return res;
      } catch (err) {
        const aborted = (err as { name?: string } | null)?.name === 'AbortError' || init?.signal?.aborted;
        if (!aborted) pushReq(m, u, 0, s);
        throw err;
      }
    };
  }

  // 4) Failed XMLHttpRequest (XHR) ring buffer (pathname only, never captures headers/tokens/bodies)
  if (typeof XMLHttpRequest !== 'undefined') {
    const proto = XMLHttpRequest.prototype, oO = proto.open, oS = proto.send;
    proto.open = function (m: string, u: string | URL, ...r: unknown[]) {
      (this as XMLHttpRequest & { __fb?: [string, string, boolean?] }).__fb = [(m || 'GET').toUpperCase(), String(u), false];
      return oO.apply(this, [m, u, ...r] as Parameters<typeof oO>);
    };
    proto.send = function (...a: Parameters<typeof oS>) {
      const m = (this as XMLHttpRequest & { __fb?: [string, string, boolean?] }).__fb;
      if (m && !isWidgetEndpoint(m[1])) {
        const s = Date.now();
        m[2] = false;
        this.addEventListener('abort', () => { m[2] = true; }, { once: true });
        this.addEventListener('loadend', () => { if (!m[2] && (this.status >= 400 || !this.status)) pushReq(m[0], m[1], this.status, s); }, { once: true });
      }
      return oS.apply(this, a);
    };
  }

  // 5) SPA route & interaction breadcrumbs
  if (typeof history !== 'undefined') {
    const wrap = (fn: History['pushState']) => function (this: History, ...a: Parameters<History['pushState']>) {
      const out = fn.apply(this, a);
      pushNav();
      window.dispatchEvent(new Event('feedbacks:nav'));
      return out;
    };
    history.pushState = wrap(history.pushState);
    history.replaceState = wrap(history.replaceState);
  }
  window.addEventListener('popstate', pushNav);

  document.addEventListener('click', (e: MouseEvent) => {
    const t = e.target as HTMLElement | null;
    if (!t || t.closest('.fb-overlay,.fb-launcher,.fb-inline,.fb-update-overlay')) return;
    const el = t.closest('button,a,[role="button"]') as HTMLElement | null;
    const label = el && scrubSecrets((el.getAttribute('aria-label') || el.textContent || el.tagName).replace(/\s+/g, ' ').trim()).slice(0, 80);
    if (el && label) pushRing(state.breadcrumbs, { type: 'click', label: `${el.tagName.toLowerCase()}: ${label}`, timestamp: d() }, MAX_BREADCRUMBS);
  }, { capture: true, passive: true });

  pushNav();
}

export function identifyCustomer(payload: FeedbacksIdentifyPayload): void {
  if (typeof window === 'undefined' || !payload || typeof payload !== 'object' || Array.isArray(payload)) return;
  const state = getState();
  const prev = state.customer;
  const switched = prev && (
    (payload.userId !== undefined && payload.userId !== prev.userId)
    || (payload.email !== undefined && payload.email !== prev.email)
  );
  state.customer = switched ? { ...payload } : { ...prev, ...payload };
}

export function clearCustomerIdentity(): void {
  if (typeof window === 'undefined') return;
  getState().customer = null;
}

export function getIdentifiedCustomer(): FeedbacksIdentifyPayload | null {
  if (typeof window === 'undefined') return null;
  return getState().customer;
}

export function recordBreadcrumb(label: string): void {
  if (typeof window === 'undefined' || !label) return;
  pushRing(getState().breadcrumbs, { type: 'custom', label: label.slice(0, 120), timestamp: d() }, MAX_BREADCRUMBS);
}

export function snapshotTelemetry(): WidgetTelemetryPayload | undefined {
  if (typeof window === 'undefined') return undefined;
  const s = getState();
  return {
    ...(s.consoleErrors.length ? { consoleErrors: [...s.consoleErrors] } : {}),
    ...(s.failedRequests.length ? { failedRequests: [...s.failedRequests] } : {}),
    ...(s.breadcrumbs.length ? { breadcrumbs: [...s.breadcrumbs] } : {}),
    viewport: { width: window.innerWidth, height: window.innerHeight },
    ...(s.appVersion ? { appVersion: s.appVersion } : {}),
    capturedAt: d(),
  };
}
