import type {
  FeedbacksIdentifyPayload,
  WidgetBreadcrumbEntry,
  WidgetConsoleErrorEntry,
  WidgetFailedRequestEntry,
  WidgetTelemetryPayload,
} from '@feedbacks/shared';

interface FlightRecorderState {
  _fb_i: boolean;
  _fb_e: WidgetConsoleErrorEntry[];
  _fb_r: WidgetFailedRequestEntry[];
  _fb_b: WidgetBreadcrumbEntry[];
  _fb_c: FeedbacksIdentifyPayload | null;
  _fb_v?: string;
}

const hasWin = typeof window !== 'undefined';
const d = () => new Date().toISOString();

function getState(): FlightRecorderState {
  const w = window as unknown as { __fbFR__?: FlightRecorderState };
  return (w.__fbFR__ ||= { _fb_i: false, _fb_e: [], _fb_r: [], _fb_b: [], _fb_c: null });
}

function pushRing<T>(arr: T[], item: T, max = 10): void {
  arr.push(item);
  if (arr.length > max) arr.splice(0, arr.length - max);
}

function safePath(raw: string): string {
  try {
    return new URL(raw, location.href).pathname.slice(0, 180);
  } catch {
    return raw.split(/[?#]/)[0].slice(0, 180);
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
    const parsed = new URL(url, location.href), p = parsed.pathname;
    return p.startsWith('/api/widget/') || p === '/widget/capture.mjs'
      || (p === '/api/feedback' && /(^|\.)feedbacks\.dev$|^localhost$|^127\.0\.0\.1$/i.test(parsed.hostname));
  } catch {
    return /\/api\/widget\/|\/widget\/capture\.mjs/.test(url);
  }
}

export function installFlightRecorder(appVersion?: string): void {
  if (!hasWin) return;
  const state = getState();
  if (appVersion) state._fb_v = appVersion.slice(0, 64);
  if (state._fb_i) return;
  state._fb_i = true;

  const pushErr = (level: 'error' | 'unhandledrejection', msg: string, source?: string) => {
    const clean = scrubSecrets(msg);
    if (clean && !clean.includes('[feedbacks.dev]')) {
      pushRing(state._fb_e, { level, message: clean, ...(source ? { source } : {}), timestamp: d() }, 12);
    }
  };
  const pushReq = (method: string, url: string, status: number, started: number) => {
    if (!isWidgetEndpoint(url)) {
      pushRing(state._fb_r, { method: method.slice(0, 10), path: safePath(url), status, durationMs: Date.now() - started, timestamp: d() });
    }
  };
  const pushNav = () => {
    const path = safePath(location.href), last = state._fb_b[state._fb_b.length - 1];
    if (!last || last.type !== 'navigation' || last.label !== path) {
      pushRing(state._fb_b, { type: 'navigation', label: path, timestamp: d() });
    }
  };

  const origError = console.error;
  console.error = (...args: unknown[]) => {
    try { pushErr('error', args.slice(0, 5).map(safeSerializeArg).join(' ').slice(0, 320)); } catch { /* ignore */ }
    return origError.apply(console, args);
  };

  addEventListener('error', (e: ErrorEvent) => {
    pushErr('error', e.message || e.error?.message || 'Script error', e.filename ? safePath(e.filename) : undefined);
  });
  addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => {
    const r = e.reason;
    pushErr('unhandledrejection', r instanceof Error ? r.message : String(r || 'Unhandled rejection'));
  });

  if (typeof fetch === 'function') {
    const origFetch = fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const m = (init?.method || (typeof input !== 'string' && !(input instanceof URL) ? input.method : 'GET') || 'GET').toUpperCase();
      const s = Date.now();
      try {
        const res = await origFetch(input, init);
        if (res.status >= 400) pushReq(m, u, res.status, s);
        return res;
      } catch (err) {
        if ((err as { name?: string } | null)?.name !== 'AbortError' && !init?.signal?.aborted) pushReq(m, u, 0, s);
        throw err;
      }
    };
  }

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

  if (typeof history !== 'undefined') {
    const wrap = (fn: History['pushState']) => function (this: History, ...a: Parameters<History['pushState']>) {
      const out = fn.apply(this, a);
      pushNav();
      dispatchEvent(new Event('feedbacks:nav'));
      return out;
    };
    history.pushState = wrap(history.pushState);
    history.replaceState = wrap(history.replaceState);
  }
  addEventListener('popstate', pushNav);

  document.addEventListener('click', (e: MouseEvent) => {
    const t = (e.target as Element | null)?.closest ? (e.target as Element) : (e.target as Node | null)?.parentElement;
    if (!t || t.closest('[data-feedbacks-capture-exclude]')) return;
    const el = t.closest('button,a,[role="button"]') as HTMLElement | null;
    const label = el && scrubSecrets((el.getAttribute('aria-label') || el.textContent || el.tagName).replace(/\s+/g, ' ').trim()).slice(0, 80);
    if (el && label) pushRing(state._fb_b, { type: 'click', label: `${el.tagName.toLowerCase()}: ${label}`, timestamp: d() });
  }, { capture: true, passive: true });

  pushNav();
}

export function identifyCustomer(payload: FeedbacksIdentifyPayload): void {
  if (!hasWin || !payload || typeof payload !== 'object' || Array.isArray(payload)) return;
  const state = getState(), prev = state._fb_c;
  const switched = prev && ((payload.userId !== undefined && payload.userId !== prev.userId) || (payload.email !== undefined && payload.email !== prev.email));
  state._fb_c = switched ? { ...payload } : { ...prev, ...payload };
}

export function clearCustomerIdentity(): void { if (hasWin) getState()._fb_c = null; }
export function getIdentifiedCustomer(): FeedbacksIdentifyPayload | null { return hasWin ? getState()._fb_c : null; }
export function recordBreadcrumb(label: string): void {
  if (hasWin && label) pushRing(getState()._fb_b, { type: 'custom', label: label.slice(0, 120), timestamp: d() });
}

export function snapshotTelemetry(): WidgetTelemetryPayload | undefined {
  if (!hasWin) return undefined;
  const s = getState();
  return {
    ...(s._fb_e.length ? { consoleErrors: [...s._fb_e] } : {}),
    ...(s._fb_r.length ? { failedRequests: [...s._fb_r] } : {}),
    ...(s._fb_b.length ? { breadcrumbs: [...s._fb_b] } : {}),
    viewport: { width: innerWidth, height: innerHeight },
    ...(s._fb_v ? { appVersion: s._fb_v } : {}),
    capturedAt: d(),
  };
}
