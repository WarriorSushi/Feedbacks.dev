import styles from './styles.css';
import type { WidgetConfig, FeedbackData, FeedbackResponse, CategoryType } from './types';
import { sanitizeFeedbackPageUrl } from './privacy';
import { accentFor, darkenHex, isLightColor, mixRgb, parseHexRGB, relLum, rgbToHex } from './color';
import type {
  WidgetBootstrapResponse,
  FeedbacksConfigUpdateEventDetail,
  SavedWidgetConfig,
} from '@feedbacks/shared';
import {
  FEEDBACKS_CONFIG_UPDATE_EVENT,
  readCachedFeedbackEnabled,
  readCachedRemoteWidgetConfig,
  writeCachedFeedbackEnabled,
  writeCachedRemoteWidgetConfig,
} from './config-cache';
import { ProductUpdatesController } from './product-updates';
import { acquireOverlay, releaseOverlay } from './overlay-coordinator';
import {
  getIdentifiedCustomer,
  installFlightRecorder,
  snapshotTelemetry,
} from './flight-recorder';

// ---- Helpers ----

const emit = (n: string, detail?: unknown) => dispatchEvent(new CustomEvent(n, { detail }));
const DEFAULT_API_URL = 'https://app.feedbacks.dev/api/feedback';
const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(str: string): string {
  return String(str).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] || ch);
}

const STAR_SVG = `<svg viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
const CHECK_SVG = `<svg viewBox="0 0 24 24"><polyline points="6 12 10 16 18 8"/></svg>`;
const ICON_PATHS: Record<string, string> = {
  chat: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  bug: 'M8 6V4a4 4 0 0 1 8 0v2M6 12a6 6 0 0 1 12 0v2a6 6 0 0 1-12 0zM2 12h4m12 0h4',
  spark: 'M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z',
  megaphone: 'M3 11v2h3l4 5V6l-4 5zm8-3 8-3v14l-8-3',
  heart: 'M12 21s-7-4.5-9-9a5 5 0 0 1 9-4 5 5 0 0 1 9 4c-2 4.5-9 9-9 9z',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm-2-11a2 2 0 1 1 3 1.7c-1 .6-1 1.3-1 2.3m0 3h.01',
  bolt: 'M13 2L3 14h8l-1 8 10-12h-8z',
  lightbulb: 'M9 18h6m-5 3h4M12 3a6 6 0 0 0-4 10.5c.6.6 1 1.5 1 2.5h6c0-1 .4-1.9 1-2.5A6 6 0 0 0 12 3z',
};
const btnIconSvg = (name?: string) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${ICON_PATHS[name || 'chat'] || ICON_PATHS.chat}"/></svg>`;
const ART_CFG: Record<string, [string, string]> = {
  terminal: ['currentColor', 'M3 4h18v16H3zm4 5 3 3-3 3m3 0h4'],
  'bug-radar': ['#F386A1', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0-5v4m0 10v4'],
  spark: ['#346BCB', ICON_PATHS.spark],
  roadmap: ['#09AEA1', 'M3 5h10v4H3zm4 6h12v4H7zm4 6h10v3H11z'],
  megaphone: ['#8B6ECD', ICON_PATHS.megaphone],
  shield: ['#03AA5C', 'M12 2l8 4v6c0 5-3 9-8 10-5-1-8-5-8-10V6zm-3 10 2 2 4-4'],
  rocket: ['#EA580C', 'M12 2c4 3 6 7 6 11l-3 3H9l-3-3c0-4 2-8 6-11zM9 16l-2 4m8-4 2 4'],
  heart: ['#E11D48', ICON_PATHS.heart],
  bolt: ['#D97706', ICON_PATHS.bolt],
  layers: ['#346BCB', 'M12 3l9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5'],
  compass: ['#0F766E', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm4 5-2 6-6 2 2-6z'],
};

const CATEGORY_META: Record<CategoryType, { icon: string; label: string }> = {
  bug:      { icon: '\u{1F41B}', label: 'Bug' },
  idea:     { icon: '\u{1F4A1}', label: 'Idea' },
  praise:   { icon: '\u{1F389}', label: 'Praise' },
  question: { icon: '\u{2753}', label: 'Question' },
};

const STAR_LABELS = ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'];

type WidgetRuntimeOptions = {
  manualPresentation?: boolean;
};

type OpenFeedbackEventDetail = {
  projectKey?: string;
};

type ScreenshotErrorCode =
  | 'RENDERER_LOAD_FAILED'
  | 'CAPTURE_TIMEOUT'
  | 'CAPTURE_FAILED'
  | 'ENCODE_FAILED'
  | 'IMAGE_TYPE_UNSUPPORTED'
  | 'IMAGE_TOO_LARGE'
  | 'IMAGE_DIMENSIONS_TOO_LARGE'
  | 'IMAGE_DECODE_FAILED';

type CaptureRendererModule = {
  captureVisibleViewport(root: Element): Promise<HTMLCanvasElement>;
};

type ScreenshotCaptureDiagnostic = {
  code: ScreenshotErrorCode;
  message: string;
  renderer: 'snapdom';
};

class ScreenshotError extends Error {
  constructor(readonly code: ScreenshotErrorCode, message: string, _c?: unknown) { super(message); }
}

const captureRendererPromises = new Map<string, Promise<CaptureRendererModule>>();
const SCREENSHOT_CAPTURE_TIMEOUT_MS = 12_000;
let activeWidgetInstances = 0;

// ---- Widget Class ----

class FeedbacksWidget {
  private cfg: Required<Pick<WidgetConfig, 'projectKey'>> & WidgetConfig;
  private _fb_io = false;
  private _fb_ln: HTMLElement | null = null;
  private _fb_ov: HTMLElement | null = null;
  private _fb_st: HTMLStyleElement | null = null;
  private _fb_lf: HTMLElement | null = null;
  private screenshotData: string | null = null;
  private screenshotDiagnostic: ScreenshotCaptureDiagnostic | null = null;
  private selectedCategory: CategoryType | '' = 'idea';
  private _fb_sr = 0;
  private _fb_hr = 0;
  private _fb_mr = 3;
  private _fb_kd: ((e: KeyboardEvent) => void) | null = null;
  private _fb_esc: ((e: KeyboardEvent) => void) | null = null;
  private _fb_tv: Record<string, string> = {};
  private _fb_upd: ProductUpdatesController | null = null;
  private feedbackEnabled = false;
  private _fb_ic: HTMLElement | null = null;
  private _fb_mh: HTMLElement | null = null;
  private triggerSelector: string | null = null;
  private _fb_bc: AbortController | null = null;
  private _fb_stmr: number | null = null;
  private _fb_sctl: AbortController | null = null;
  private _fb_ao: number | null = null;
  private _fb_ds = false;
  private manualPresentation: boolean;

  constructor(config: WidgetConfig, options: WidgetRuntimeOptions = {}) {
    this.cfg = { position: 'bottom-right', embedMode: 'modal', ...config };
    this.manualPresentation = options.manualPresentation === true;
    installFlightRecorder();
    this._fb_bt();
  }

  static init(config: WidgetConfig): FeedbacksWidget {
    return new FeedbacksWidget(config);
  }

  private _fb_bt(): void {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this._fb_su());
    } else {
      this._fb_su();
    }
  }

  private _fb_su(): void {
    if (this._fb_ds) return;
    this._fb_is();
    window.addEventListener('feedbacks:open', this._fb_po);
    window.addEventListener(FEEDBACKS_CONFIG_UPDATE_EVENT, this.handleConfigUpdate);
    void this.initializeModules();
  }

  private _fb_po = (event: Event): void => {
    const detail = (event as CustomEvent<OpenFeedbackEventDetail>).detail;
    if (detail?.projectKey && detail.projectKey !== this.cfg.projectKey) return;
    this.open();
  };

  private handleConfigUpdate = (event: Event): void => {
    const detail = (event as CustomEvent<FeedbacksConfigUpdateEventDetail>).detail;
    if (!detail?.config || detail.projectKey !== this.cfg.projectKey) return;
    this.applyFeedbackConfiguration(detail.config, this.feedbackEnabled);
  };

  private applyFeedbackConfiguration(nextConfig: SavedWidgetConfig, feedbackEnabled: boolean): void {
    const hadFeedbackPresentation = this.feedbackEnabled;
    const placementChanged = this.cfg.embedMode !== nextConfig.embedMode || this.cfg.target !== nextConfig.target;
    const preserveActiveDraft = feedbackEnabled && !placementChanged && this.hasActiveFeedbackDraft();
    if (hadFeedbackPresentation && !preserveActiveDraft) this._fb_td();

    this.cfg = { ...this.cfg, ...nextConfig, projectKey: this.cfg.projectKey };
    if (!nextConfig.enableScreenshot) {
      this.screenshotData = null;
      this.screenshotDiagnostic = null;
    }
    this._fb_th();
    this.feedbackEnabled = feedbackEnabled;

    if (this.feedbackEnabled) {
      if (!hadFeedbackPresentation || !preserveActiveDraft) {
        this.setupFeedbackPresentation();
      } else {
        [this._fb_ln, this._fb_ic, this._fb_ov]
          .filter((element): element is HTMLElement => Boolean(element))
          .forEach((element) => this._fb_at(element));
      }
    }
  }

  private async initializeModules(): Promise<void> {
    const storage = this._fb_gs('localStorage');
    const cachedConfig = readCachedRemoteWidgetConfig(storage, this.cfg.projectKey);
    const cachedFeedbackEnabled = readCachedFeedbackEnabled(storage, this.cfg.projectKey);
    if (cachedConfig) {
      this.cfg = { ...this.cfg, ...cachedConfig, projectKey: this.cfg.projectKey };
    }
    this._fb_th();

    this.feedbackEnabled = cachedFeedbackEnabled ?? this.cfg.feedbackEnabled ?? true;
    if (this.feedbackEnabled) this.setupFeedbackPresentation();

    const bootstrap = await this.loadBootstrap();
    if (this._fb_ds) return;

    if (bootstrap) {
      writeCachedRemoteWidgetConfig(storage, this.cfg.projectKey, bootstrap.feedbackConfig);
      writeCachedFeedbackEnabled(storage, this.cfg.projectKey, bootstrap.modules.feedback);

      this.applyFeedbackConfiguration(bootstrap.feedbackConfig, bootstrap.modules.feedback);

      if (bootstrap.modules.updates) {
        this._fb_upd = new ProductUpdatesController(this.cfg, () => this._fb_io, bootstrap.updates);
      }
    } else if (this.cfg.enableUpdates) {
      // Compatibility for legacy embeds while the bootstrap endpoint is
      // unavailable. A successful bootstrap remains authoritative.
      this._fb_upd = new ProductUpdatesController(this.cfg, () => this._fb_io);
    }
  }

  private hasActiveFeedbackDraft(): boolean {
    if (this._fb_io) return true;
    const fields = this._fb_ic?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select');
    return Array.from(fields || []).some((f) =>
      f instanceof HTMLInputElement && /^(checkbox|radio)$/.test(f.type) ? f.checked : Boolean(f.value),
    );
  }

  private _fb_td(): void {
    if (this._fb_ao !== null) {
      window.clearTimeout(this._fb_ao);
      this._fb_ao = null;
    }
    this.close();
    this._fb_ln?.remove();
    this._fb_ln = null;
    document.removeEventListener('click', this.handleDelegatedTriggerClick);
    this.triggerSelector = null;
    this._fb_ic?.remove();
    this._fb_ic = null;
    if (this._fb_kd) {
      document.removeEventListener('keydown', this._fb_kd);
      this._fb_kd = null;
    }
  }

  private handleDelegatedTriggerClick = (event: Event): void => {
    if (!this.triggerSelector || !(event.target instanceof Element)) return;
    const trigger = event.target.closest(this.triggerSelector) as HTMLElement | null;
    if (!trigger || !this.feedbackEnabled) return;
    event.preventDefault();
    this.open(trigger);
  };

  private setupFeedbackPresentation(): void {
    if (this.manualPresentation && this.cfg.embedMode !== 'inline') return;

    if (this.cfg.embedMode === 'inline') {
      this._fb_ri();
    } else if (this.cfg.embedMode === 'trigger') {
      this._fb_tr();
    } else {
      this._fb_rl();
    }

    // Keyboard shortcut
    if (this.cfg.openOnKey) {
      const parts = this.cfg.openOnKey.toLowerCase().split('+');
      const key = parts.pop()!;
      this._fb_kd = (e) => {
        const modOk = (!parts.includes('shift') || e.shiftKey) &&
                      (!parts.includes('ctrl') || e.ctrlKey) &&
                      (!parts.includes('alt') || e.altKey);
        if (modOk && e.key.toLowerCase() === key) {
          e.preventDefault();
          this._fb_io ? this.close() : this.open();
        }
      };
      document.addEventListener('keydown', this._fb_kd);
    }

    // Auto-open
    if (this.cfg.openAfterMs && this.cfg.openAfterMs > 0) {
      this._fb_ao = window.setTimeout(() => {
        this._fb_ao = null;
        if (!this._fb_io && !this._fb_ds) this.open();
      }, this.cfg.openAfterMs);
    }
  }

  /**
   * The bootstrap is additive: failure deliberately leaves the historical
   * feedback behaviour in place. This is the safety property that permits a
   * gradual migration away from the legacy updates endpoint.
   */
  private async loadBootstrap(): Promise<WidgetBootstrapResponse | null> {
    const endpoint = this._fb_bu();
    const controller = new AbortController();
    this._fb_bc = controller;
    const timeout = window.setTimeout(() => controller.abort(), 4_000);
    try {
      const response = await fetch(endpoint, { signal: controller.signal });
      if (!response.ok) return null;
      const payload = await response.json() as Partial<WidgetBootstrapResponse> | null;
      if (!payload || typeof payload !== 'object' || typeof payload.modules?.feedback !== 'boolean' || !payload.feedbackConfig || typeof payload.feedbackConfig !== 'object') {
        return null;
      }
      return payload as WidgetBootstrapResponse;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
      if (this._fb_bc === controller) this._fb_bc = null;
    }
  }

  private _fb_bu(): string {
    const url = new URL('/api/widget/bootstrap', this.cfg.apiUrl || DEFAULT_API_URL);
    url.search = `projectKey=${encodeURIComponent(this.cfg.projectKey)}&runtimeVersion=2.0.0`;
    return url.toString();
  }

  private _fb_gs(kind: 'localStorage' | 'sessionStorage'): Storage | null {
    try { return window[kind]; } catch { return null; }
  }

  private _fb_fh(): HTMLElement | null {
    if (this._fb_mh?.isConnected) return this._fb_mh;
    const host = Array.from(document.querySelectorAll<HTMLElement>('[data-feedbacks-host]'))
      .find((element) => element.dataset.feedbacksHost === this.cfg.projectKey) || null;
    this._fb_mh = host;
    return host;
  }

  // ---- Styles & Theme ----

  private _fb_is(): void {
    activeWidgetInstances += 1;
    if (!document.getElementById('fb-widget-styles')) {
      this._fb_st = document.createElement('style');
      this._fb_st.id = 'fb-widget-styles';
      this._fb_st.textContent = styles;
      document.head.appendChild(this._fb_st);
    }
  }

  private _fb_th(): void {
    // Store values and apply them when containers are created
    this._fb_tv = {};

    // Inherit host font
    try {
      const hostFont = getComputedStyle(document.body).fontFamily;
      if (hostFont) this._fb_tv['--fb-font'] = hostFont;
    } catch { /* ignore */ }

    const color = this.cfg.primaryColor || '#346BCB';
    const lightPrimary = isLightColor(color);
    this._fb_tv['--fb-primary'] = color;
    this._fb_tv['--fb-primary-hover'] = darkenHex(color);
    this._fb_tv['--fb-primary-fg'] = lightPrimary ? '#111827' : '#faf9f5';
    const rgb = parseHexRGB(color);
    if (rgb) this._fb_tv['--fb-primary-rgb'] = rgb.join(', ');

    const p = this.cfg.stylePreset || 'rounded';
    if (p === 'sharp' || p === 'dark') {
      this._fb_tv['--fb-radius'] = '0px';
      this._fb_tv['--fb-radius-sm'] = '0px';
    } else if (p === 'minimal') {
      this._fb_tv['--fb-radius'] = '6px';
      this._fb_tv['--fb-radius-sm'] = '4px';
    }
    const bg = this.cfg.backgroundColor || (p === 'dark' ? '#262b38' : undefined);
    const surfaceRgb = (bg && parseHexRGB(bg)) || [250, 249, 245];
    const darkSurface = relLum(surfaceRgb) <= 0.2;
    this._fb_tv['--fb-pink'] = darkSurface ? '#f386a1' : '#d94d73';
    this._fb_tv['--fb-dev'] = darkSurface ? '#f8f8f2' : '#111827';
    if (rgb) {
      this._fb_tv['--fb-accent-text'] = accentFor(rgb, surfaceRgb);
      this._fb_tv['--fb-soft-bg'] = rgbToHex(mixRgb(rgb, surfaceRgb, 0.86));
    }
    if (!lightPrimary && darkSurface) {
      this._fb_tv['--fb-primary-border'] = 'rgba(255,255,255,0.28)';
    }
    if (bg) {
      this._fb_tv['--fb-bg'] = bg;
      if (darkSurface) {
        this._fb_tv['--fb-text'] = '#f8f8f2';
        this._fb_tv['--fb-text-muted'] = 'rgba(248,248,242,0.72)';
        this._fb_tv['--fb-border'] = 'rgba(255,255,255,0.18)';
        this._fb_tv['--fb-bg-secondary'] = 'rgba(255,255,255,0.06)';
        this._fb_tv['--fb-error-bg'] = 'rgba(239,68,68,0.14)';
        this._fb_tv['--fb-error-border'] = 'rgba(239,68,68,0.45)';
        this._fb_tv['--fb-error-text'] = '#fca5a5';
      }
    } else if (p === 'sharp') {
      this._fb_tv['--fb-border'] = '#1e1e1e';
    }

    if (this.cfg.modalWidth) {
      this._fb_tv['--fb-modal-width'] = this.cfg.modalWidth + 'px';
    }
  }

  private _fb_at(el: HTMLElement): void {
    const resetKeys = ['bg','bg-secondary','text','text-muted','border','radius','radius-sm','modal-width','accent-text','soft-bg','primary-border','pink','dev','error-bg','error-border','error-text'];
    for (const k of resetKeys) el.style.removeProperty(`--fb-${k}`);
    for (const [key, value] of Object.entries(this._fb_tv)) {
      el.style.setProperty(key, value);
    }
  }

  // ---- Launcher ----

  private _fb_rl(): void {
    this._fb_ln = document.createElement('button');
    const pos = this.cfg.position || 'bottom-right';
    const bs = this.cfg.embedMode === 'sidebar-tab' ? 'edge-tab' : (this.cfg.buttonStyle || 'pill');
    this._fb_ln.className = `fb-launcher fb-pos-${pos} fb-btn-${bs}`;
    const label = this.cfg.buttonText ?? 'Feedback';
    const bi = this.cfg.buttonIcon || 'chat';
    this._fb_ln.innerHTML = bs === 'icon'
      ? btnIconSvg(bi === 'none' ? 'chat' : bi)
      : bi === 'none'
        ? `<span>${escapeHtml(label)}</span>`
        : `${btnIconSvg(bi)}<span>${escapeHtml(label)}</span>`;
    this._fb_ln.setAttribute('aria-label', label);
    this._fb_ln.setAttribute('aria-haspopup', 'dialog');
    if (bs === 'icon') this._fb_ln.title = label;
    this._fb_ln.dataset.feedbacksCaptureExclude = 'true';
    this._fb_ln.addEventListener('click', () => this.open(this._fb_ln));
    this._fb_at(this._fb_ln);
    document.body.append(this._fb_ln);
  }

  // ---- Trigger Mode ----

  private _fb_tr(): void {
    const sel = this.cfg.target || '[data-feedbacks-trigger]';
    try { document.querySelector(sel); } catch { return; }
    this.triggerSelector = sel;
    document.addEventListener('click', this.handleDelegatedTriggerClick);
  }

  // ---- Inline Mode ----

  private _fb_ri(): void {
    let target: Element | null = null;
    try {
      target = this.cfg.target ? document.querySelector(this.cfg.target) : null;
    } catch {
      this._fb_lg('Bad inline sel');
    }
    target ||= this._fb_fh();
    if (!target) { this._fb_lg('No inline target'); return; }
    const container = document.createElement('div');
    this._fb_ic = container;
    container.className = 'fb-inline';
    container.dataset.feedbacksCaptureExclude = 'true';
    container.innerHTML = this._fb_bf(false);
    this._fb_at(container);
    (target as HTMLElement).innerHTML = '';
    (target as HTMLElement).appendChild(container);
    this._fb_bn(container, false);
    void this._fb_rc(container, false);
  }

  // ---- Modal ----

  open(opener?: HTMLElement | null): void {
    if (!this.feedbackEnabled) return;
    if (this._fb_upd?.isOpen()) this._fb_upd.closeUpdates();
    if (this._fb_io) return;
    acquireOverlay(this, 'feedback', () => this.close());
    this._fb_io = true;
    this._fb_lf = opener && opener.isConnected ? opener : (document.activeElement as HTMLElement | null);

    const mode = this.cfg.embedMode || 'modal';
    const pos = this.cfg.position || 'bottom-right';
    const isDr = mode === 'drawer' || mode === 'sidebar-tab';
    const isPop = mode === 'popover';
    const isL = pos.endsWith('left');
    const isT = pos.startsWith('top');

    this._fb_ov = document.createElement('div');
    this._fb_ov.className = `fb-overlay${isDr ? ` fb-od${isL ? ' fb-odl' : ''}` : isPop ? ` fb-op fb-op${isT ? 't' : 'b'} fb-op${isL ? 'l' : 'r'}` : ''}`;
    this._fb_ov.dataset.feedbacksCaptureExclude = 'true';
    this._fb_ov.onclick = (e) => { if (e.target === this._fb_ov) this.close(); };

    const modal = document.createElement('div');
    modal.className = `fb-modal${isDr ? ' fb-pd' : isPop ? ' fb-pp' : ''}`;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', String(!isPop));
    modal.setAttribute('aria-label', this.cfg.formTitle || 'Send Feedback');
    modal.innerHTML = this._fb_bf(true);

    if (this.cfg.scale && this.cfg.scale !== 1) {
      modal.style.transform = `scale(${this.cfg.scale})`;
    }

    this._fb_ov.appendChild(modal);
    this._fb_at(this._fb_ov);
    document.body.append(this._fb_ov);
    if (!isPop) document.body.style.overflow = 'hidden';

    // Trigger animation
    requestAnimationFrame(() => this._fb_ov?.classList.add('fb-visible'));

    // Focus trap
    this._fb_ft(modal);

    // Focus textarea
    const ta = modal.querySelector('.fb-textarea') as HTMLTextAreaElement | null;
    setTimeout(() => ta?.focus(), 100);

    // ESC close
    this._fb_esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') this.close();
    };
    document.addEventListener('keydown', this._fb_esc);

    this._fb_bn(modal, true);
    this._fb_rc(modal, true);
  }

  close(): void {
    releaseOverlay(this);
    if (this._fb_stmr !== null) {
      window.clearTimeout(this._fb_stmr);
      this._fb_stmr = null;
    }
    this._fb_sctl?.abort();
    this._fb_sctl = null;
    this.screenshotData = null;
    this.screenshotDiagnostic = null;
    if (this._fb_esc) {
      document.removeEventListener('keydown', this._fb_esc);
      this._fb_esc = null;
    }
    if (!this._fb_io || !this._fb_ov) return;
    this._fb_io = false;
    this._fb_ov.classList.remove('fb-visible');
    const overlay = this._fb_ov;
    setTimeout(() => overlay.remove(), 300);
    this._fb_ov = null;
    document.body.style.overflow = '';
    if (this._fb_lf?.isConnected && this._fb_lf.focus) this._fb_lf.focus();
    else this._fb_ln?.focus();
  }

  private _fb_ft(container: HTMLElement): void {
    const sel = ':is(button,textarea,input,select,[tabindex]):not([disabled],[tabindex="-1"])';
    container.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusable = Array.from(container.querySelectorAll<HTMLElement>(sel));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  // ---- Build Form HTML ----

  private _fb_bf(isModal: boolean): string {
    const t = this.cfg;
    const id = isModal ? 'm' : 'i';
    const cats = t.enableType !== false ? `<div class="fb-field"><label class="fb-label">Category</label><div class="fb-categories" role="radiogroup" aria-label="Feedback category">${(['bug','idea','praise','question'] as const).map(c => `<button type="button" class="fb-cat-btn" data-cat="${c}" role="radio" aria-checked="false" aria-label="${CATEGORY_META[c].label}"><span class="fb-cat-icon">${CATEGORY_META[c].icon}</span>${CATEGORY_META[c].label}</button>`).join('')}</div></div>` : '';
    const stars = t.enableRating !== false ? `<div class="fb-field"><label class="fb-label">Rating</label><div class="fb-stars" role="radiogroup" aria-label="Rating">${[1,2,3,4,5].map(n => `<button type="button" class="fb-star" data-val="${n}" role="radio" aria-checked="false" aria-label="${n} star${n>1?'s':''}">${STAR_SVG}</button>`).join('')}<span class="fb-star-label"></span></div></div>` : '';
    const shot = t.enableScreenshot ? `<div class="fb-field"><div class="fb-screenshot-row"><button type="button" class="fb-btn-sm fb-capture-btn">\u{1F4F8} Capture screenshot</button><button type="button" class="fb-btn-sm fb-choose-screenshot-btn">Choose image</button><input id="fb-screenshot-${id}" type="file" class="fb-screenshot-input" accept="image/png,image/jpeg" tabindex="-1" aria-hidden="true"/><span class="fb-screenshot-badge" role="status" aria-live="polite"></span></div><span class="fb-help">Captures visible page or upload PNG/JPG.${t.screenshotRequired ? ' Required.' : ''}</span></div>` : '';
    const att = t.enableAttachment ? `<div class="fb-field"><label for="fb-file-${id}" class="fb-label">Attachment (optional)</label><input id="fb-file-${id}" type="file" class="fb-file-input" accept="image/png,image/jpeg"/><span class="fb-help">PNG or JPG, max ${t.attachmentMaxMB || 5} MB</span></div>` : '';
    const cap = t.requireCaptcha ? `<div class="fb-field"><div class="fb-captcha" id="fb-captcha-${id}"></div></div>` : '';
    const effectiveArt = t.headerArt || 'rocket';
    const art = effectiveArt === 'custom' && t.headerArtUrl
      ? `<div class="fb-art"><img src="${escapeHtml(t.headerArtUrl)}" alt="" onerror="this.parentElement.style.display='none'"/></div>`
      : effectiveArt !== 'none' && ART_CFG[effectiveArt]
        ? `<div class="fb-art" aria-hidden="true"><svg viewBox="0 0 24 24" fill="${effectiveArt === 'spark' ? '#346BCB' : 'none'}" stroke="${ART_CFG[effectiveArt][0]}" stroke-width="2"><path d="${ART_CFG[effectiveArt][1]}"/></svg></div>`
        : '';
    const cfs = (t.customFields || []).slice(0, 3).map((f) => {
      const fid = `fb-cf-${id}-${escapeHtml(f.id)}`;
      const req = f.required ? ' required' : '';
      const lbl = `${escapeHtml(f.label)}${f.required ? ' *' : ''}`;
      if (f.type === 'checkbox') {
        return `<div class="fb-field"><label class="fb-cf-chk"><input id="${fid}" type="checkbox" class="fb-cf" data-cf="${escapeHtml(f.id)}"${req}/><span>${lbl}</span></label></div>`;
      }
      if (f.type === 'select' && f.options?.length) {
        return `<div class="fb-field"><label for="${fid}" class="fb-label">${lbl}</label><select id="${fid}" class="fb-input fb-cf" data-cf="${escapeHtml(f.id)}"${req}><option value="">Select...</option>${f.options.map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join('')}</select></div>`;
      }
      return `<div class="fb-field"><label for="${fid}" class="fb-label">${lbl}</label><input id="${fid}" type="text" class="fb-input fb-cf" data-cf="${escapeHtml(f.id)}" placeholder="${escapeHtml(f.placeholder || '')}" maxlength="200"${req}/></div>`;
    }).join('');
    const pwr = t.showPoweredBy !== false ? '<div class="fb-powered"><span>Powered by</span> <a href="https://www.feedbacks.dev/?utm_source=widget&utm_medium=powered_by" target="_blank" rel="noopener noreferrer"><span class="fb-b-p">feedbacks</span><span class="fb-b-d">.dev</span></a></div>' : '';
    return `<div class="fb-header">${art}<div class="fb-header-text"><h3 class="fb-title">${escapeHtml(t.formTitle || 'Send Feedback')}</h3><p class="fb-subtitle">${escapeHtml(t.formSubtitle || 'Share your thoughts')}</p></div>${isModal ? '<button type="button" class="fb-close" aria-label="Close">&times;</button>' : ''}</div><div class="fb-body"><form class="fb-form" novalidate>${cats}<div class="fb-field"><label for="fb-msg-${id}" class="fb-label">${escapeHtml(t.messageLabel || 'Your feedback')} *</label><textarea id="fb-msg-${id}" class="fb-textarea" placeholder="${escapeHtml(t.messagePlaceholder || "What's on your mind?")}" required minlength="2" maxlength="2000"></textarea><span class="fb-char-count">0 / 2,000</span><div class="fb-similar" hidden aria-live="polite"></div></div>${cfs}${stars}<div class="fb-field"><label for="fb-email-${id}" class="fb-label">${escapeHtml(t.emailLabel || 'Email')} ${t.requireEmail ? '*' : '(optional)'}</label><input id="fb-email-${id}" type="email" class="fb-input" placeholder="you@example.com"${t.requireEmail ? ' required' : ''}/></div>${shot}${att}<input type="text" name="fb_hp" class="fb-hp" autocomplete="off" tabindex="-1" aria-hidden="true"/>${cap}<div class="fb-actions">${isModal ? `<button type="button" class="fb-btn-cancel">${escapeHtml(t.cancelButtonText || 'Cancel')}</button>` : ''}<button type="submit" class="fb-btn-submit">${escapeHtml(t.submitButtonText || 'Send Feedback')}</button></div></form></div>${pwr}`;
  }

  // ---- Bind Form Logic ----

  private _fb_bn(container: HTMLElement, isModal: boolean): void {
    const q = (s: string) => container.querySelector<HTMLElement>(s);
    const id = isModal ? 'm' : 'i';
    const form = q('.fb-form') as HTMLFormElement;
    const textarea = q(`#fb-msg-${id}`) as HTMLTextAreaElement;
    const emailInput = q(`#fb-email-${id}`) as HTMLInputElement;
    const charCount = q('.fb-char-count') as HTMLElement;
    const submitBtn = q('.fb-btn-submit') as HTMLButtonElement;
    const closeBtn = q('.fb-close');
    const cancelBtn = q('.fb-btn-cancel');
    const captureBtn = q('.fb-capture-btn') as HTMLButtonElement | null;
    const chooseScreenshotBtn = q('.fb-choose-screenshot-btn') as HTMLButtonElement | null;
    const screenshotInput = q(`#fb-screenshot-${id}`) as HTMLInputElement | null;
    const screenshotBadge = q('.fb-screenshot-badge');
    const fileInput = q(`#fb-file-${id}`) as HTMLInputElement | null;
    const draftStorage = this._fb_gs('sessionStorage');
    const draftKey = `feedbacks:draft:${this.cfg.projectKey}`;
    let restoredDraft: { message?: string; email?: string; category?: CategoryType; rating?: number; customFields?: Record<string, string | boolean> } = {};
    try {
      restoredDraft = JSON.parse(draftStorage?.getItem(draftKey) || '{}');
    } catch {
      restoredDraft = {};
    }
    if (typeof restoredDraft.message === 'string') textarea.value = restoredDraft.message.slice(0, 2000);
    if (emailInput && typeof restoredDraft.email === 'string') emailInput.value = restoredDraft.email.slice(0, 320);
    if (restoredDraft.customFields && typeof restoredDraft.customFields === 'object') {
      for (const el of Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('.fb-cf'))) {
        const key = el.dataset.cf;
        if (!key || !(key in restoredDraft.customFields)) continue;
        const val = restoredDraft.customFields[key];
        if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = Boolean(val);
        else if (typeof val === 'string') el.value = val;
      }
    }
    const readCustomFieldsDraft = () => {
      const cf: Record<string, string | boolean> = {};
      for (const el of Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('.fb-cf'))) {
        const key = el.dataset.cf;
        if (!key) continue;
        if (el instanceof HTMLInputElement && el.type === 'checkbox') cf[key] = el.checked;
        else if (el.value) cf[key] = el.value.slice(0, 200);
      }
      return Object.keys(cf).length > 0 ? cf : undefined;
    };
    const persistDraft = () => {
      try {
        draftStorage?.setItem(draftKey, JSON.stringify({
          message: textarea.value,
          email: emailInput?.value || '',
          category: this.selectedCategory || undefined,
          rating: this._fb_sr || undefined,
          customFields: readCustomFieldsDraft(),
        }));
      } catch {
        // Storage may be disabled; the live form remains usable.
      }
    };
    form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('.fb-cf').forEach((el) => {
      const onCfChange = () => { this._fb_ce(el); persistDraft(); };
      el.addEventListener('input', onCfChange);
      el.addEventListener('change', onCfChange);
    });

    // Close / cancel
    closeBtn?.addEventListener('click', () => this.close());
    cancelBtn?.addEventListener('click', () => this.close());

    // Char count & live duplicate deflection
    const similarBox = container.querySelector('.fb-similar') as HTMLElement | null;
    const votedSimilar = new Set<string>();
    const similarBase = new URL('/api/widget/similar', this.cfg.apiUrl || DEFAULT_API_URL).toString();

    const hideSim = () => { if (similarBox) { similarBox.hidden = true; similarBox.innerHTML = ''; } };
    const lookupSimilar = (q: string) => {
      if (!similarBox) return;
      if (this._fb_stmr !== null) window.clearTimeout(this._fb_stmr);
      this._fb_sctl?.abort();
      if (q.length < 8) { hideSim(); return; }
      this._fb_stmr = window.setTimeout(async () => {
        const ctrl = new AbortController();
        this._fb_sctl = ctrl;
        try {
          const url = `${similarBase}?apiKey=${encodeURIComponent(this.cfg.projectKey)}&q=${encodeURIComponent(q.slice(0, 180))}`;
          const res = await fetch(url, { signal: ctrl.signal });
          if (!res.ok) return;
          const data = await res.json() as { matches?: Array<{ id: string; message: string; vote_count: number }> };
          const matches = data.matches || [];
          if (!matches.length) { hideSim(); return; }
          similarBox.hidden = false;
          similarBox.innerHTML = `<div class="fb-sim-hd">Already requested? +1</div>` + matches.map((m) => {
            const done = votedSimilar.has(m.id);
            return `<div class="fb-sim-row"><span class="fb-sim-txt">${escapeHtml(m.message)}</span><button type="button" class="fb-sim-btn" data-id="${escapeHtml(m.id)}" ${done ? 'disabled' : ''}>${done ? 'Voted' : `+1 (${m.vote_count})`}</button></div>`;
          }).join('');
          similarBox.querySelectorAll<HTMLButtonElement>('.fb-sim-btn').forEach((btn) => {
            btn.addEventListener('click', async () => {
              const fid = btn.dataset.id;
              if (!fid || votedSimilar.has(fid)) return;
              const prevLabel = btn.textContent || '+1 Me too';
              btn.disabled = true;
              btn.textContent = 'Voting...';
              try {
                const vr = await fetch(similarBase, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ apiKey: this.cfg.projectKey, feedbackId: fid, customer: getIdentifiedCustomer() || undefined }),
                });
                const vj = await vr.json().catch(() => null) as { vote_count?: number } | null;
                if (vr.ok) {
                  votedSimilar.add(fid);
                  btn.textContent = `Voted (${vj?.vote_count ?? '+1'})`;
                } else {
                  btn.disabled = false;
                  btn.textContent = prevLabel;
                }
              } catch {
                btn.disabled = false;
                btn.textContent = prevLabel;
              }
            });
          });
        } catch { /* ignore aborted or offline */ }
      }, 350);
    };

    const updateCharacterCount = () => {
      const len = textarea.value.length;
      charCount.textContent = `${len.toLocaleString()} / 2,000`;
      charCount.className = 'fb-char-count' + (len > 1950 ? ' fb-char-danger' : len > 1800 ? ' fb-char-warn' : '');
    };
    updateCharacterCount();
    textarea?.addEventListener('input', () => {
      this._fb_ce(textarea);
      updateCharacterCount();
      persistDraft();
      lookupSimilar(textarea.value.trim());
    });
    emailInput?.addEventListener('input', () => {
      this._fb_ce(emailInput);
      persistDraft();
    });

    // Category buttons
    const validCategories: CategoryType[] = ['bug', 'idea', 'praise', 'question'];
    this.selectedCategory = validCategories.some((category) => category === restoredDraft.category)
      ? restoredDraft.category as CategoryType
      : 'idea';
    container.querySelectorAll<HTMLElement>('.fb-cat-btn').forEach(btn => {
      const active = btn.dataset.cat === this.selectedCategory;
      btn.classList.toggle('fb-active', active);
      btn.setAttribute('aria-checked', String(active));
      btn.addEventListener('click', () => {
        const cat = btn.dataset.cat as CategoryType;
        this.selectedCategory = this.selectedCategory === cat ? '' : cat;
        container.querySelectorAll<HTMLElement>('.fb-cat-btn').forEach(b => {
          const active = b.dataset.cat === this.selectedCategory;
          b.classList.toggle('fb-active', active);
          b.setAttribute('aria-checked', String(active));
        });
        persistDraft();
      });
    });

    // Star rating
    this._fb_sr = Number.isInteger(restoredDraft.rating)
      && Number(restoredDraft.rating) >= 1
      && Number(restoredDraft.rating) <= 5
      ? Number(restoredDraft.rating)
      : 0;
    this._fb_hr = 0;
    const starLabel = container.querySelector('.fb-star-label') as HTMLElement | null;
    const updateStars = () => {
      const display = this._fb_hr || this._fb_sr;
      container.querySelectorAll<HTMLElement>('.fb-star').forEach(s => {
        const val = parseInt(s.dataset.val || '0');
        const svg = s.querySelector('svg path') as SVGPathElement | null;
        if (!svg) return;
        if (val <= display) {
          svg.className.baseVal = this._fb_hr ? 'fb-star-hover' : 'fb-star-filled';
        } else {
          svg.className.baseVal = 'fb-star-empty';
        }
        s.setAttribute('aria-checked', String(val === this._fb_sr));
      });
      if (starLabel) starLabel.textContent = STAR_LABELS[display] || '';
    };
    container.querySelectorAll<HTMLElement>('.fb-star').forEach(s => {
      s.addEventListener('click', () => {
        const val = parseInt(s.dataset.val || '0');
        this._fb_sr = this._fb_sr === val ? 0 : val;
        this._fb_hr = 0;
        updateStars();
        persistDraft();
      });
      s.addEventListener('mouseenter', () => { this._fb_hr = parseInt(s.dataset.val || '0'); updateStars(); });
      s.addEventListener('mouseleave', () => { this._fb_hr = 0; updateStars(); });
    });
    updateStars();

    // Screenshot
    const setBusy = (on: boolean) => { if (captureBtn) captureBtn.disabled = on; if (chooseScreenshotBtn) chooseScreenshotBtn.disabled = on; };
    const setScreenshotStatus = (message: string, tone: 'success' | 'error' | 'muted', title = '') => {
      if (!screenshotBadge) return;
      screenshotBadge.textContent = message;
      screenshotBadge.className = `fb-screenshot-badge fb-screenshot-${tone}`;
      screenshotBadge.title = title;
    };
    captureBtn?.addEventListener('click', async () => {
      setBusy(true);
      captureBtn.textContent = 'Capturing...';
      setScreenshotStatus('Capturing...', 'muted');
      try {
        this.screenshotData = await this._fb_cs();
        this.screenshotDiagnostic = null;
        setScreenshotStatus('Screenshot ready', 'success');
      } catch (error) {
        const d = this._fb_rsf(error);
        setScreenshotStatus(`Capture failed (${d.code}). Choose image.`, 'error', d.message);
      }
      setBusy(false);
      captureBtn.textContent = '\u{1F4F8} Capture screenshot';
    });
    chooseScreenshotBtn?.addEventListener('click', () => screenshotInput?.click());
    screenshotInput?.addEventListener('change', async () => {
      const image = screenshotInput.files?.[0];
      if (!image) return;
      setBusy(true);
      setScreenshotStatus('Loading...', 'muted');
      try {
        this.screenshotData = await this._fb_esf(image);
        setScreenshotStatus('Screenshot ready', 'success');
      } catch (error) {
        const d = this._fb_rsf(error);
        this.screenshotData = null;
        setScreenshotStatus(`Invalid image (${d.code}).`, 'error', d.message);
      } finally {
        screenshotInput.value = '';
        setBusy(false);
      }
    });

    const err = (msg: string, field?: HTMLElement | null) => this._fb_se(container, msg, field);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Honeypot
      const hp = form.querySelector<HTMLInputElement>('[name="fb_hp"]');
      if (hp && hp.value) { this._fb_lg('Spam'); return; }

      const message = textarea.value.trim();
      const email = emailInput?.value.trim() || '';

      if (!message || message.length < 2) { err('Enter at least 2 characters.', textarea); return; }
      if (message.length > 2000) { err('Max 2,000 characters.', textarea); return; }
      if (this.cfg.requireEmail && !email) { err('Enter an email address.', emailInput); return; }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err('Enter a valid email.', emailInput); return; }
      if (this.cfg.screenshotRequired && !this.screenshotData) {
        err('Screenshot: capture the page or choose an image before sending.', captureBtn || chooseScreenshotBtn);
        return;
      }
      if (!this.cfg.projectKey) { err('Missing key.'); return; }
      if (navigator.onLine === false) {
        err('Offline. Draft saved.');
        return;
      }

      // Custom fields
      const customFields: Record<string, string | boolean> = {};
      for (const el of Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('.fb-cf'))) {
        const key = el.dataset.cf;
        if (!key) continue;
        const fieldMeta = (this.cfg.customFields || []).find((f) => f.id === key);
        const label = fieldMeta?.label || 'Required field';
        if (el instanceof HTMLInputElement && el.type === 'checkbox') {
          if (el.required && !el.checked) { err(`${label}: required.`, el); return; }
          customFields[key] = el.checked;
        } else {
          const val = el.value.trim();
          if (el.required && !val) { err(`${label}: required.`, el); return; }
          if (val) customFields[key] = val.slice(0, 200);
        }
      }

      // Captcha check
      if (this.cfg.requireCaptcha) {
        const tokenEl = q(`#fb-captcha-token-${id}`) as HTMLInputElement | null;
        if (!tokenEl?.value) { err('Complete the captcha.'); return; }
      }

      // Attachment validation
      const file = fileInput?.files?.[0];
      if (file) {
        const maxMB = this.cfg.attachmentMaxMB || 5;
        const allowed = (this.cfg.allowedAttachmentMimes || ['image/png','image/jpeg'])
          .filter((type): type is 'image/png' | 'image/jpeg' => type === 'image/png' || type === 'image/jpeg');
        if (!allowed.some(type => type === file.type)) { err('PNG or JPG only.', fileInput); return; }
        if (file.size > maxMB * 1024 * 1024) { err(`Under ${maxMB} MB.`, fileInput); return; }
      }

      this._fb_sl(submitBtn, true);

      try {
        const submissionId = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : undefined;
        const captchaToken = container.querySelector<HTMLInputElement>(`#fb-captcha-token-${id}`)?.value || '';
        const telemetry = snapshotTelemetry();
        const customer = getIdentifiedCustomer();
        const effectiveEmail = email || customer?.email || '';
        const data: FeedbackData = {
          apiKey: this.cfg.projectKey,
          submissionId,
          submissionContext: this.cfg.submissionContext,
          message,
          email: effectiveEmail || undefined,
          url: sanitizeFeedbackPageUrl(window.location.href),
          userAgent: navigator.userAgent,
          type: this.selectedCategory || undefined,
          rating: this._fb_sr || undefined,
          telemetry,
          customer: customer || undefined,
          customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
          screenshotCaptureErrorCode: this.screenshotDiagnostic?.code,
          screenshotCaptureErrorMessage: this.screenshotDiagnostic?.message,
          screenshotCaptureRenderer: this.screenshotDiagnostic?.renderer,
          turnstileToken: this.cfg.captchaProvider === 'turnstile' ? captchaToken || undefined : undefined,
          hcaptchaToken: this.cfg.captchaProvider === 'hcaptcha' ? captchaToken || undefined : undefined,
        };
        let response: FeedbackResponse;
        if (file || this.screenshotData) {
          const fd = new FormData();
          for (const [k, v] of Object.entries(data)) {
            if (v !== undefined) fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
          }
          if (this.screenshotData) fd.append('screenshot', this.dataUrlToBlob(this.screenshotData), 'screenshot.jpg');
          if (file) fd.append('attachment', file);
          response = await this._fb_sm(fd);
        } else {
          response = await this._fb_sm(data);
        }

        emit('feedbacks:submitted', { id: response.id, submissionContext: this.cfg.submissionContext });
        draftStorage?.removeItem(draftKey);
        this.screenshotData = null;
        this.screenshotDiagnostic = null;
        this._fb_ss(container, isModal);
      } catch (e) {
        err(e instanceof Error ? e.message : 'Send failed. Retry.');
        this._fb_sl(submitBtn, false);
      }
    });
  }

  // ---- API ----

  private async _fb_sm(data: FeedbackData | FormData, attempt = 1): Promise<FeedbackResponse> {
    const url = this.cfg.apiUrl || DEFAULT_API_URL;
    const controller = new AbortController();
    const timeoutMs = data instanceof FormData ? 20_000 : 8_000;
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const isForm = data instanceof FormData;
      const res = await fetch(url, {
        method: 'POST',
        headers: isForm ? undefined : { 'Content-Type': 'application/json' },
        body: isForm ? data : JSON.stringify(data),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const error = new Error((json?.error || json?.message) || `HTTP ${res.status}`) as Error & { retriable?: boolean };
        error.retriable = res.status === 408 || res.status === 429 || res.status >= 500;
        throw error;
      }
      return json as FeedbackResponse;
    } catch (err) {
      clearTimeout(timeout);
      const retryable = (err as Error & { retriable?: boolean })?.retriable
        || err instanceof TypeError
        || (err instanceof DOMException && err.name === 'AbortError');
      if (attempt < this._fb_mr && retryable) {
        this._fb_lg(`Retry ${attempt}`);
        await new Promise(r => setTimeout(r, 500 * attempt));
        return this._fb_sm(data, attempt + 1);
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Upload timed out. Try again.');
      }
      throw err;
    }
  }

  // ---- Screenshot ----

  private async _fb_cs(): Promise<string> {
    try {
      const renderer = await this._fb_wst(
        this._fb_lcr(),
        'RENDERER_LOAD_FAILED',
      );
      const canvas = await this._fb_wst(
        renderer.captureVisibleViewport(document.documentElement),
        'CAPTURE_TIMEOUT',
      );
      const encoded = this._fb_eis(canvas, canvas.width, canvas.height);
      if (!encoded) throw new ScreenshotError('ENCODE_FAILED', 'Over 2.8 MB');
      return encoded;
    } catch (error) {
      if (error instanceof ScreenshotError) throw error;
      throw new ScreenshotError('CAPTURE_FAILED', this._fb_em(error, 'Capture failed.'), error);
    }
  }

  private async _fb_lcr(): Promise<CaptureRendererModule> {
    let rendererUrl: string;
    try {
      const feedbackUrl = new URL(this.cfg.apiUrl || DEFAULT_API_URL, window.location.href);
      rendererUrl = new URL('/widget/capture.mjs', feedbackUrl.origin).href;
    } catch (error) {
      throw new ScreenshotError('RENDERER_LOAD_FAILED', 'Bad URL', error);
    }

    let rendererPromise = captureRendererPromises.get(rendererUrl);
    if (!rendererPromise) {
      rendererPromise = import(rendererUrl) as Promise<CaptureRendererModule>;
      captureRendererPromises.set(rendererUrl, rendererPromise);
      rendererPromise.catch(() => captureRendererPromises.delete(rendererUrl));
    }
    try {
      const renderer = await rendererPromise;
      if (typeof renderer.captureVisibleViewport !== 'function') throw new Error('Missing');
      return renderer;
    } catch (error) {
      throw new ScreenshotError('RENDERER_LOAD_FAILED', this._fb_em(error, 'Load failed'), error);
    }
  }

  private _fb_wst<T>(promise: Promise<T>, timeoutCode: ScreenshotErrorCode): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        reject(new ScreenshotError(timeoutCode, 'Timed out'));
      }, SCREENSHOT_CAPTURE_TIMEOUT_MS);
      promise.then(
        value => { window.clearTimeout(timeout); resolve(value); },
        error => { window.clearTimeout(timeout); reject(error); },
      );
    });
  }

  private async _fb_esf(file: File): Promise<string> {
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
      throw new ScreenshotError('IMAGE_TYPE_UNSUPPORTED', 'PNG or JPG only.');
    }
    if (file.size > 12 * 1024 * 1024) {
      throw new ScreenshotError('IMAGE_TOO_LARGE', 'Max 12 MB.');
    }

    let source: CanvasImageSource;
    let cleanup = () => {};
    try {
      if (typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(file);
        source = bitmap;
        cleanup = () => bitmap.close();
      } else {
        const objectUrl = URL.createObjectURL(file);
        cleanup = () => URL.revokeObjectURL(objectUrl);
        const image = new Image();
        image.decoding = 'async';
        image.src = objectUrl;
        await image.decode();
        source = image;
      }
      const width = 'naturalWidth' in source ? source.naturalWidth : source.width;
      const height = 'naturalHeight' in source ? source.naturalHeight : source.height;
      if (width < 1 || height < 1 || width * height > 40_000_000) {
        throw new ScreenshotError('IMAGE_DIMENSIONS_TOO_LARGE', 'Max 40MP.');
      }
      const encoded = this._fb_eis(source, width, height);
      if (!encoded) throw new ScreenshotError('IMAGE_TOO_LARGE', 'Image too large.');
      return encoded;
    } catch (error) {
      if (error instanceof ScreenshotError) throw error;
      throw new ScreenshotError('IMAGE_DECODE_FAILED', this._fb_em(error, 'Bad image.'), error);
    } finally {
      cleanup();
    }
  }

  private dataUrlToBlob(dataUrl: string): Blob {
    const [header, payload] = dataUrl.split(',', 2);
    if (!header || !payload) throw new ScreenshotError('ENCODE_FAILED', 'Bad image');
    const mime = /^data:([^;]+);base64$/.exec(header)?.[1] || 'image/jpeg';
    const b = atob(payload), bytes = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  private _fb_rsf(error: unknown): ScreenshotCaptureDiagnostic {
    const diagnostic = error instanceof ScreenshotError
      ? error
      : new ScreenshotError('CAPTURE_FAILED', this._fb_em(error, 'Capture failed.'), error);
    const detail = {
      code: diagnostic.code,
      message: diagnostic.message.slice(0, 240),
      renderer: 'snapdom' as const,
    };
    this.screenshotDiagnostic = detail;
    console.warn('[feedbacks.dev] capture', detail);
    emit('feedbacks:screenshot-error', detail);
    return detail;
  }

  private _fb_em(error: unknown, fallback: string): string {
    return error instanceof Error && error.message ? error.message : fallback;
  }

  private _fb_eis(source: CanvasImageSource, sourceWidth: number, sourceHeight: number): string | null {
    const maxWidth = 1920;
    const maxHeight = 1080;
    const maxBytes = 2.8 * 1024 * 1024;
    const scale = Math.min(1, maxWidth / sourceWidth, maxHeight / sourceHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));

    const context = canvas.getContext('2d');
    if (!context) return null;
    context.fillStyle = '#faf9f5';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.82, 0.68, 0.54, 0.42]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (Math.ceil((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75) <= maxBytes) return dataUrl;
    }
    return null;
  }

  // ---- Captcha ----

  private async _fb_rc(container: HTMLElement, isModal: boolean): Promise<void> {
    if (!this.cfg.requireCaptcha) return;
    const id = isModal ? 'm' : 'i';
    const el = container.querySelector<HTMLElement>(`#fb-captcha-${id}`);
    const isTurnstile = this.cfg.captchaProvider === 'turnstile';
    const sitekey = isTurnstile ? this.cfg.turnstileSiteKey : this.cfg.hcaptchaSiteKey;
    if (!el || !sitekey) return;
    const hidden = document.createElement('input');
    hidden.type = 'hidden';
    hidden.id = `fb-captcha-token-${id}`;
    el.parentElement?.appendChild(hidden);
    try {
      await this._fb_ls(isTurnstile ? 'https://challenges.cloudflare.com/turnstile/v0/api.js' : 'https://js.hcaptcha.com/1/api.js?render=explicit');
    const api = (window as unknown as Record<string, { render?: (e: HTMLElement, o: Record<string, unknown>) => void }>)[isTurnstile ? 'turnstile' : 'hcaptcha'];
    api?.render?.(el, { sitekey, callback: (token: string) => { hidden.value = token; } });
    } catch { this._fb_lg('Captcha err'); }
  }

  private async _fb_ls(src: string): Promise<void> {
    if (document.querySelector(`script[src="${src}"]`)) return;
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject();
      document.head.appendChild(s);
    });
  }

  // ---- UI helpers ----

  private _fb_sl(btn: HTMLButtonElement, loading: boolean): void {
    btn.disabled = loading;
    if (loading) btn.innerHTML = '<span class="fb-spinner"></span> Sending...';
    else btn.textContent = this.cfg.submitButtonText || 'Send Feedback';
  }

  private _fb_ce(field: HTMLElement): void {
    const errorId = field.getAttribute('aria-describedby');
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
    if (errorId?.startsWith('fb-field-error-')) {
      const root = field.getRootNode() as Document | ShadowRoot;
      root.getElementById(errorId)?.remove();
    }
  }

  private _fb_se(container: HTMLElement, message: string, field?: HTMLElement | null): void {
    container.querySelector('.fb-error')?.remove();
    container.querySelectorAll<HTMLElement>('[aria-invalid="true"]').forEach((item) => this._fb_ce(item));
    const b = container.querySelector('.fb-body');
    if (!b) return;
    const d = document.createElement('div');
    d.className = 'fb-error';
    d.setAttribute('role', 'alert');
    if (field) {
      const eid = `fb-field-error-${field.id || 'field'}`;
      d.id = eid;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', eid);
    }
    d.textContent = message;
    b.insertBefore(d, b.firstChild);
    field?.focus();
  }

  private _fb_ss(container: HTMLElement, isModal: boolean): void {
    const title = this.cfg.successTitle || 'Thank you!';
    const desc = this.cfg.successDescription || 'Your feedback has been sent.';

    const header = container.querySelector('.fb-header'), body = container.querySelector('.fb-body'), powered = container.querySelector('.fb-powered');
    header?.remove();
    powered?.remove();
    if (body) {
      body.innerHTML = `<div class="fb-success"><div class="fb-success-icon">${CHECK_SVG}</div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(desc)}</p>${isModal ? '<button type="button" class="fb-btn-submit">Close</button>' : ''}</div>`;
      body.querySelector('.fb-btn-submit')?.addEventListener('click', () => this.close());
    }

    if (isModal) {
      setTimeout(() => { if (this._fb_io) this.close(); }, 4000);
    } else {
      setTimeout(() => {
        if (container.parentElement) {
          container.innerHTML = this._fb_bf(false);
          this._fb_bn(container, false);
          void this._fb_rc(container, false);
        }
      }, 5000);
    }
  }

  private _fb_lg(msg: string): void {
    if (this.cfg.debug) console.log('[fb]', msg);
  }

  destroy(): void {
    this._fb_ds = true;
    window.removeEventListener('feedbacks:open', this._fb_po);
    window.removeEventListener(FEEDBACKS_CONFIG_UPDATE_EVENT, this.handleConfigUpdate);
    this._fb_bc?.abort();
    this._fb_bc = null;
    this._fb_td();
    this._fb_upd?.destroy();
    this._fb_upd = null;
    releaseOverlay(this);
    this._fb_ov?.remove();
    activeWidgetInstances = Math.max(0, activeWidgetInstances - 1);
    if (activeWidgetInstances === 0) {
      document.getElementById('fb-widget-styles')?.remove();
    }
    this._fb_st = null;
    document.body.style.overflow = '';
  }

  openUpdates(): Promise<boolean> { return this._fb_upd?.openUpdates() || Promise.resolve(false); }
  closeUpdates(): void { this._fb_upd?.closeUpdates(); }
  getUnreadUpdateCount(): number { return this._fb_upd?.getUnreadUpdateCount() || 0; }
  refreshUpdates(): Promise<void> { return this._fb_upd?.refreshUpdates() || Promise.resolve(); }
}

export default FeedbacksWidget;
