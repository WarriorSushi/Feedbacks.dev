import type {
  FeedbacksIdentifyPayload,
  WidgetBreadcrumbEntry,
  WidgetConsoleErrorEntry,
  WidgetFailedRequestEntry,
  WidgetTelemetryPayload,
} from '@feedbacks/shared';

const MAX_ERRORS = 12;
const MAX_REQUESTS = 8;
const MAX_BREADCRUMBS = 10;

interface FlightRecorderState {
  installed: boolean;
  consoleErrors: WidgetConsoleErrorEntry[];
  failedRequests: WidgetFailedRequestEntry[];
  breadcrumbs: WidgetBreadcrumbEntry[];
  customer: FeedbacksIdentifyPayload | null;
  appVersion?: string;
}

const STATE_KEY = '__feedbacksFlightRecorder__';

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

function pushRing<T>(arr: T[], item: T, max: number): void {
  arr.push(item);
  if (arr.length > max) arr.splice(0, arr.length - max);
}

function safePath(raw: string): string {
  try {
    const parsed = new URL(raw, window.location.href);
    return parsed.pathname.slice(0, 180);
  } catch {
    return raw.split('?')[0].split('#')[0].slice(0, 180);
  }
}

export function installFlightRecorder(appVersion?: string): void {
  if (typeof window === 'undefined') return;
  const state = getState();
  if (appVersion) state.appVersion = appVersion.slice(0, 64);
  if (state.installed) return;
  state.installed = true;

  // 1) Console error hook (non-intrusive)
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    try {
      const msg = args
        .map((a) => (a instanceof Error ? a.message : typeof a === 'string' ? a : JSON.stringify(a)))
        .join(' ')
        .slice(0, 260);
      if (msg && !msg.includes('[feedbacks.dev]')) {
        pushRing(state.consoleErrors, {
          level: 'error',
          message: msg,
          timestamp: new Date().toISOString(),
        }, MAX_ERRORS);
      }
    } catch { /* ignore serialization errors */ }
    return origError.apply(console, args);
  };

  // 2) Uncaught runtime errors & unhandled rejections
  window.addEventListener('error', (event: ErrorEvent) => {
    const message = (event.message || event.error?.message || 'Script error').slice(0, 260);
    pushRing(state.consoleErrors, {
      level: 'error',
      message,
      source: event.filename ? safePath(event.filename) : undefined,
      timestamp: new Date().toISOString(),
    }, MAX_ERRORS);
  });

  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const message = (reason instanceof Error ? reason.message : String(reason || 'Unhandled promise rejection')).slice(0, 260);
    pushRing(state.consoleErrors, {
      level: 'unhandledrejection',
      message,
      timestamp: new Date().toISOString(),
    }, MAX_ERRORS);
  });

  // 3) Failed fetch ring buffer (status >= 400 or network throw, strips query strings)
  if (typeof window.fetch === 'function') {
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const method = (init?.method || (typeof input !== 'string' && !(input instanceof URL) ? input.method : 'GET') || 'GET').toUpperCase();
      const started = Date.now();
      try {
        const res = await origFetch(input, init);
        if (res.status >= 400 && !urlStr.includes('/api/feedback') && !urlStr.includes('/api/widget')) {
          pushRing(state.failedRequests, {
            method: method.slice(0, 10),
            path: safePath(urlStr),
            status: res.status,
            durationMs: Date.now() - started,
            timestamp: new Date().toISOString(),
          }, MAX_REQUESTS);
        }
        return res;
      } catch (err) {
        if (!urlStr.includes('/api/feedback') && !urlStr.includes('/api/widget')) {
          pushRing(state.failedRequests, {
            method: method.slice(0, 10),
            path: safePath(urlStr),
            status: 0,
            durationMs: Date.now() - started,
            timestamp: new Date().toISOString(),
          }, MAX_REQUESTS);
        }
        throw err;
      }
    };
  }

  // 4) Lightweight interaction breadcrumbs
  document.addEventListener('click', (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target || target.closest('.fb-overlay,.fb-launcher')) return;
    const el = target.closest('button,a,[role="button"]') as HTMLElement | null;
    if (!el) return;
    const label = (el.getAttribute('aria-label') || el.textContent || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!label) return;
    pushRing(state.breadcrumbs, {
      type: 'click',
      label: `${el.tagName.toLowerCase()}: ${label}`,
      timestamp: new Date().toISOString(),
    }, MAX_BREADCRUMBS);
  }, { capture: true, passive: true });

  // Initial route breadcrumb
  pushRing(state.breadcrumbs, {
    type: 'navigation',
    label: safePath(window.location.href),
    timestamp: new Date().toISOString(),
  }, MAX_BREADCRUMBS);
}

export function identifyCustomer(payload: FeedbacksIdentifyPayload): void {
  if (typeof window === 'undefined' || !payload || typeof payload !== 'object') return;
  const state = getState();
  state.customer = { ...state.customer, ...payload };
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
  pushRing(getState().breadcrumbs, {
    type: 'custom',
    label: label.slice(0, 120),
    timestamp: new Date().toISOString(),
  }, MAX_BREADCRUMBS);
}

export function snapshotTelemetry(): WidgetTelemetryPayload | undefined {
  if (typeof window === 'undefined') return undefined;
  const state = getState();
  return {
    ...(state.consoleErrors.length > 0 ? { consoleErrors: [...state.consoleErrors] } : {}),
    ...(state.failedRequests.length > 0 ? { failedRequests: [...state.failedRequests] } : {}),
    ...(state.breadcrumbs.length > 0 ? { breadcrumbs: [...state.breadcrumbs] } : {}),
    viewport: { width: window.innerWidth, height: window.innerHeight },
    ...(state.appVersion ? { appVersion: state.appVersion } : {}),
    capturedAt: new Date().toISOString(),
  };
}
