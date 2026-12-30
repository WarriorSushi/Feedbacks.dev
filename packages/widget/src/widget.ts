import styles from './styles.css';
import type { WidgetConfig, FeedbackData, FeedbackResponse, CategoryType } from './types';
import { sanitizeFeedbackPageUrl } from './privacy';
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

type RGB = [number, number, number];

function parseHexRGB(hex: string): RGB | null {
  const m = /^#([0-9a-f]{3,6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
}

function rgbToHex(rgb: RGB): string {
  return `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

function darkenHex(hex: string, amount = 20): string {
  const rgb = parseHexRGB(hex);
  return rgb ? rgbToHex(rgb.map((v) => v - amount) as RGB) : hex;
}

function relLum(rgb: RGB): number {
  const [r, g, b] = rgb.map((c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function isLightColor(hex: string): boolean {
  const rgb = parseHexRGB(hex);
  return rgb ? relLum(rgb) > 0.2 : false;
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function accentFor(fg: RGB, bg: RGB): string {
  const bgL = relLum(bg);
  const ratio = (c: RGB) => { const l = relLum(c); return (Math.max(l, bgL) + 0.05) / (Math.min(l, bgL) + 0.05); };
  if (ratio(fg) >= 4.5) return rgbToHex(fg);
  const target: RGB = bgL > 0.2 ? [17, 24, 39] : [255, 255, 255];
  for (let i = 1; i <= 8; i++) {
    const c = mixRgb(fg, target, i / 8);
    if (ratio(c) >= 4.5) return rgbToHex(c);
  }
  return rgbToHex(target);
}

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
const CHAT_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`;
const CHECK_SVG = `<svg viewBox="0 0 24 24"><polyline points="6 12 10 16 18 8"/></svg>`;
const ART_PATHS: Record<string, string> = {
  terminal: `<rect x="3" y="4" width="18" height="16"/><path d="M7 9l3 3-3 3m3 0h4"/>`,
  'bug-radar': `<g stroke="#F386A1"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v4m0 10v4M3 12h4m10 0h4"/></g>`,
  spark: `<path fill="#346BCB" stroke="none" d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12z"/>`,
  roadmap: `<g stroke="#09AEA1"><rect x="3" y="5" width="10" height="4"/><rect x="7" y="11" width="12" height="4"/><rect x="11" y="17" width="10" height="3"/></g>`,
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
  constructor(
    readonly code: ScreenshotErrorCode,
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'ScreenshotError';
  }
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
    return Array.from(fields || []).some((field) =>
      field instanceof HTMLInputElement && (field.type === 'checkbox' || field.type === 'radio')
        ? field.checked
        : Boolean(field.value),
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
      if (!response.ok) throw new Error(`Bootstrap request failed: ${response.status}`);
      const payload = await response.json() as Partial<WidgetBootstrapResponse> | null;
      if (!payload || typeof payload !== 'object' || typeof payload.modules?.feedback !== 'boolean' || !payload.feedbackConfig || typeof payload.feedbackConfig !== 'object') {
        throw new Error('Invalid bootstrap response');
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
    const feedbackUrl = this.cfg.apiUrl || 'https://app.feedbacks.dev/api/feedback';
    const url = new URL('/api/widget/bootstrap', feedbackUrl);
    url.searchParams.set('projectKey', this.cfg.projectKey);
    url.searchParams.set('runtimeVersion', '2.0.0');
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
    if (document.getElementById('fb-widget-styles')) return;
    this._fb_st = document.createElement('style');
    this._fb_st.id = 'fb-widget-styles';
    this._fb_st.textContent = styles;
    document.head.appendChild(this._fb_st);
  }

  private _fb_th(): void {
    // Store values and apply them when containers are created
    this._fb_tv = {};

    // Inherit host font
    try {
      const hostFont = getComputedStyle(document.body).fontFamily;
      if (hostFont) this._fb_tv['--fb-font'] = hostFont;
    } catch { /* ignore */ }

    const color = this.cfg.primaryColor || '#6366f1';
    const lightPrimary = isLightColor(color);
    this._fb_tv['--fb-primary'] = color;
    this._fb_tv['--fb-primary-hover'] = darkenHex(color);
    this._fb_tv['--fb-primary-fg'] = lightPrimary ? '#111827' : '#ffffff';
    const rgb = parseHexRGB(color);
    if (rgb) this._fb_tv['--fb-primary-rgb'] = rgb.join(', ');

    const p = this.cfg.stylePreset;
    if (p === 'sharp' || p === 'dark') {
      this._fb_tv['--fb-radius'] = '0px';
      this._fb_tv['--fb-radius-sm'] = '0px';
    } else if (p === 'minimal') {
      this._fb_tv['--fb-radius'] = '6px';
      this._fb_tv['--fb-radius-sm'] = '4px';
    }
    const bg = this.cfg.backgroundColor || (p === 'dark' ? '#1e1e1e' : undefined);
    const surfaceRgb = (bg && parseHexRGB(bg)) || [255, 255, 255];
    const darkSurface = relLum(surfaceRgb) <= 0.2;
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
    const resetKeys = [
      '--fb-bg', '--fb-bg-secondary', '--fb-text', '--fb-text-muted', '--fb-border',
      '--fb-radius', '--fb-radius-sm', '--fb-modal-width', '--fb-accent-text',
      '--fb-soft-bg', '--fb-primary-border',
      '--fb-error-bg', '--fb-error-border', '--fb-error-text',
    ];
    for (const k of resetKeys) el.style.removeProperty(k);
    for (const [key, value] of Object.entries(this._fb_tv)) {
      el.style.setProperty(key, value);
    }
  }

  // ---- Launcher ----

  private _fb_rl(): void {
    this._fb_ln = document.createElement('button');
    const pos = this.cfg.position || 'bottom-right';
    const bs = this.cfg.buttonStyle || 'pill';
    this._fb_ln.className = `fb-launcher fb-pos-${pos} fb-btn-${bs}`;
    const label = this.cfg.buttonText ?? 'Feedback';
    this._fb_ln.innerHTML = bs === 'icon' ? CHAT_SVG : `${CHAT_SVG}<span>${escapeHtml(label)}</span>`;
    this._fb_ln.setAttribute('aria-label', label);
    this._fb_ln.setAttribute('aria-haspopup', 'dialog');
    if (bs === 'icon') this._fb_ln.title = label;
    this._fb_ln.dataset.feedbacksCaptureExclude = 'true';
    this._fb_ln.addEventListener('click', () => this.open(this._fb_ln));
    this._fb_at(this._fb_ln);
    document.body.appendChild(this._fb_ln);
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
      this._fb_lg('Invalid inline selector');
    }
    target ||= this._fb_fh();
    if (!target) { this._fb_lg('Inline target not found'); return; }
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

    this._fb_ov = document.createElement('div');
    this._fb_ov.className = 'fb-overlay';
    this._fb_ov.dataset.feedbacksCaptureExclude = 'true';
    this._fb_ov.addEventListener('click', (e) => { if (e.target === this._fb_ov) this.close(); });

    const modal = document.createElement('div');
    modal.className = 'fb-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', this.cfg.formTitle || 'Send Feedback');
    modal.innerHTML = this._fb_bf(true);

    if (this.cfg.scale && this.cfg.scale !== 1) {
      modal.style.transform = `scale(${this.cfg.scale})`;
    }

    this._fb_ov.appendChild(modal);
    this._fb_at(this._fb_ov);
    document.body.appendChild(this._fb_ov);
    document.body.style.overflow = 'hidden';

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
    const sel = 'button:not([disabled]),textarea:not([disabled]),input:not([disabled]):not([tabindex="-1"]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';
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
    const shot = t.enableScreenshot ? `<div class="fb-field"><div class="fb-screenshot-row"><button type="button" class="fb-btn-sm fb-capture-btn">\u{1F4F8} Capture screenshot</button><button type="button" class="fb-btn-sm fb-choose-screenshot-btn">Choose image</button><input id="fb-screenshot-${id}" type="file" class="fb-screenshot-input" accept="image/png,image/jpeg" tabindex="-1" aria-hidden="true"/><span class="fb-screenshot-badge" role="status" aria-live="polite"></span></div><span class="fb-help">Captures the visible page. If automatic capture is blocked, choose a PNG or JPG instead.${t.screenshotRequired ? ' Required.' : ''}</span></div>` : '';
    const att = t.enableAttachment ? `<div class="fb-field"><label for="fb-file-${id}" class="fb-label">Attachment (optional)</label><input id="fb-file-${id}" type="file" class="fb-file-input" accept="image/png,image/jpeg"/><span class="fb-help">PNG or JPG, max ${t.attachmentMaxMB || 5} MB</span></div>` : '';
    const cap = t.requireCaptcha ? `<div class="fb-field"><div class="fb-captcha" id="fb-captcha-${id}"></div></div>` : '';
    const art = t.headerArt === 'custom' && t.headerArtUrl
      ? `<div class="fb-art"><img src="${escapeHtml(t.headerArtUrl)}" alt="" onerror="this.parentElement.style.display='none'"/></div>`
      : t.headerArt && ART_PATHS[t.headerArt]
        ? `<div class="fb-art" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${ART_PATHS[t.headerArt]}</svg></div>`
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
    const pwr = t.showPoweredBy !== false ? '<div class="fb-powered"><span>Powered by</span> <a href="https://www.feedbacks.dev/?utm_source=widget&utm_medium=powered_by" target="_blank" rel="noopener noreferrer">feedbacks.dev</a></div>' : '';
    return `<div class="fb-header">${art}<div class="fb-header-text"><h3 class="fb-title">${escapeHtml(t.formTitle || 'Send Feedback')}</h3><p class="fb-subtitle">${escapeHtml(t.formSubtitle || 'Help us improve by sharing your thoughts')}</p></div>${isModal ? '<button type="button" class="fb-close" aria-label="Close">&times;</button>' : ''}</div><div class="fb-body"><form class="fb-form" novalidate>${cats}<div class="fb-field"><label for="fb-msg-${id}" class="fb-label">${escapeHtml(t.messageLabel || 'Your feedback')} *</label><textarea id="fb-msg-${id}" class="fb-textarea" placeholder="${escapeHtml(t.messagePlaceholder || "What's on your mind?")}" required minlength="2" maxlength="2000"></textarea><span class="fb-char-count">0 / 2,000</span><div class="fb-similar" hidden aria-live="polite"></div></div>${cfs}${stars}<div class="fb-field"><label for="fb-email-${id}" class="fb-label">${escapeHtml(t.emailLabel || 'Email')} ${t.requireEmail ? '*' : '(optional)'}</label><input id="fb-email-${id}" type="email" class="fb-input" placeholder="you@example.com"${t.requireEmail ? ' required' : ''}/></div>${shot}${att}<input type="text" name="fb_hp" class="fb-hp" autocomplete="off" tabindex="-1" aria-hidden="true"/>${cap}<div class="fb-actions">${isModal ? `<button type="button" class="fb-btn-cancel">${escapeHtml(t.cancelButtonText || 'Cancel')}</button>` : ''}<button type="submit" class="fb-btn-submit">${escapeHtml(t.submitButtonText || 'Send Feedback')}</button></div></form></div>${pwr}`;
  }

  // ---- Bind Form Logic ----

  private _fb_bn(container: HTMLElement, isModal: boolean): void {
    const id = isModal ? 'm' : 'i';
    const form = container.querySelector('.fb-form') as HTMLFormElement;
    const textarea = container.querySelector(`#fb-msg-${id}`) as HTMLTextAreaElement;
    const emailInput = container.querySelector(`#fb-email-${id}`) as HTMLInputElement;
    const charCount = container.querySelector('.fb-char-count') as HTMLElement;
    const submitBtn = container.querySelector('.fb-btn-submit') as HTMLButtonElement;
    const closeBtn = container.querySelector('.fb-close') as HTMLElement | null;
    const cancelBtn = container.querySelector('.fb-btn-cancel') as HTMLElement | null;
    const captureBtn = container.querySelector('.fb-capture-btn') as HTMLButtonElement | null;
    const chooseScreenshotBtn = container.querySelector('.fb-choose-screenshot-btn') as HTMLButtonElement | null;
    const screenshotInput = container.querySelector(`#fb-screenshot-${id}`) as HTMLInputElement | null;
    const screenshotBadge = container.querySelector('.fb-screenshot-badge') as HTMLElement | null;
    const fileInput = container.querySelector(`#fb-file-${id}`) as HTMLInputElement | null;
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
    const similarBase = new URL('/api/widget/similar', this.cfg.apiUrl || 'https://app.feedbacks.dev/api/feedback').toString();

    const lookupSimilar = (q: string) => {
      if (!similarBox) return;
      if (this._fb_stmr !== null) window.clearTimeout(this._fb_stmr);
      this._fb_sctl?.abort();
      if (q.length < 8) { similarBox.hidden = true; similarBox.innerHTML = ''; return; }
      this._fb_stmr = window.setTimeout(async () => {
        const ctrl = new AbortController();
        this._fb_sctl = ctrl;
        try {
          const url = `${similarBase}?apiKey=${encodeURIComponent(this.cfg.projectKey)}&q=${encodeURIComponent(q.slice(0, 180))}`;
          const res = await fetch(url, { signal: ctrl.signal });
          if (!res.ok) return;
          const data = await res.json() as { matches?: Array<{ id: string; message: string; vote_count: number }> };
          const matches = data.matches || [];
          if (!matches.length) { similarBox.hidden = true; similarBox.innerHTML = ''; return; }
          similarBox.hidden = false;
          similarBox.innerHTML = `<div class="fb-sim-hd">Already requested? Save time with +1</div>` + matches.map((m) => {
            const done = votedSimilar.has(m.id);
            return `<div class="fb-sim-row"><span class="fb-sim-txt">${escapeHtml(m.message)}</span><button type="button" class="fb-sim-btn" data-id="${escapeHtml(m.id)}" ${done ? 'disabled' : ''}>${done ? 'Voted' : `+1 Me too (${m.vote_count})`}</button></div>`;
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
    const setScreenshotStatus = (message: string, tone: 'success' | 'error' | 'muted', title = '') => {
      if (!screenshotBadge) return;
      screenshotBadge.textContent = message;
      screenshotBadge.className = `fb-screenshot-badge fb-screenshot-${tone}`;
      screenshotBadge.title = title;
    };
    if (captureBtn) {
      captureBtn.addEventListener('click', async () => {
        captureBtn.disabled = true;
        if (chooseScreenshotBtn) chooseScreenshotBtn.disabled = true;
        captureBtn.textContent = 'Capturing...';
        setScreenshotStatus('Preparing capture...', 'muted');
        try {
          this.screenshotData = await this._fb_cs();
          this.screenshotDiagnostic = null;
          setScreenshotStatus('Screenshot ready', 'success');
        } catch (error) {
          const diagnostic = this._fb_rsf(error);
          setScreenshotStatus(
            `Automatic capture failed (${diagnostic.code}). Choose an image instead.`,
            'error',
            diagnostic.message,
          );
        }
        captureBtn.disabled = false;
        if (chooseScreenshotBtn) chooseScreenshotBtn.disabled = false;
        captureBtn.textContent = '\u{1F4F8} Capture screenshot';
      });
    }
    chooseScreenshotBtn?.addEventListener('click', () => screenshotInput?.click());
    screenshotInput?.addEventListener('change', async () => {
      const image = screenshotInput.files?.[0];
      if (!image) return;
      if (captureBtn) captureBtn.disabled = true;
      if (chooseScreenshotBtn) chooseScreenshotBtn.disabled = true;
      setScreenshotStatus('Preparing image...', 'muted');
      try {
        this.screenshotData = await this._fb_esf(image);
        setScreenshotStatus('Screenshot ready', 'success');
      } catch (error) {
        const diagnostic = this._fb_rsf(error);
        this.screenshotData = null;
        setScreenshotStatus(`Could not use image (${diagnostic.code}).`, 'error', diagnostic.message);
      } finally {
        screenshotInput.value = '';
        if (captureBtn) captureBtn.disabled = false;
        if (chooseScreenshotBtn) chooseScreenshotBtn.disabled = false;
      }
    });

    // Submit
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Honeypot
      const hp = form.querySelector<HTMLInputElement>('[name="fb_hp"]');
      if (hp && hp.value) { this._fb_lg('Spam detected'); return; }

      const message = textarea.value.trim();
      const email = emailInput?.value.trim() || '';

      if (!message || message.length < 2) { this._fb_se(container, 'Feedback message: enter at least 2 characters.', textarea); return; }
      if (message.length > 2000) { this._fb_se(container, 'Feedback message: use no more than 2,000 characters.', textarea); return; }
      if (this.cfg.requireEmail && !email) { this._fb_se(container, 'Email: enter an address.', emailInput); return; }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { this._fb_se(container, 'Email: enter a valid address.', emailInput); return; }
      if (this.cfg.screenshotRequired && !this.screenshotData) {
        this._fb_se(container, 'Screenshot: capture the page or choose an image before sending.', captureBtn || chooseScreenshotBtn);
        return;
      }
      if (!this.cfg.projectKey) { this._fb_se(container, 'Widget is missing a project key.'); return; }
      if (navigator.onLine === false) {
        this._fb_se(container, 'You appear to be offline. Your draft is saved in this tab - reconnect and try again.');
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
          if (el.required && !el.checked) { this._fb_se(container, `${label}: please check this box.`, el); return; }
          customFields[key] = el.checked;
        } else {
          const val = el.value.trim();
          if (el.required && !val) { this._fb_se(container, `${label}: this field is required.`, el); return; }
          if (val) customFields[key] = val.slice(0, 200);
        }
      }

      // Captcha check
      if (this.cfg.requireCaptcha) {
        const tokenEl = container.querySelector<HTMLInputElement>(`#fb-captcha-token-${id}`);
        if (!tokenEl?.value) { this._fb_se(container, 'Please complete the captcha.'); return; }
      }

      // Attachment validation
      const file = fileInput?.files?.[0];
      if (file) {
        const maxMB = this.cfg.attachmentMaxMB || 5;
        const allowed = (this.cfg.allowedAttachmentMimes || ['image/png','image/jpeg'])
          .filter((type): type is 'image/png' | 'image/jpeg' => type === 'image/png' || type === 'image/jpeg');
        if (!allowed.some(type => type === file.type)) { this._fb_se(container, 'Attachment: choose a PNG or JPG file.', fileInput); return; }
        if (file.size > maxMB * 1024 * 1024) { this._fb_se(container, `Attachment: choose a file smaller than ${maxMB} MB.`, fileInput); return; }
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

        window.dispatchEvent(new CustomEvent('feedbacks:submitted', {
          detail: { id: response.id, submissionContext: this.cfg.submissionContext },
        }));
        draftStorage?.removeItem(draftKey);
        this.screenshotData = null;
        this.screenshotDiagnostic = null;
        this._fb_ss(container, isModal);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to send feedback. Please try again.';
        this._fb_se(container, msg);
        this._fb_sl(submitBtn, false);
      }
    });
  }

  // ---- API ----

  private async _fb_sm(data: FeedbackData | FormData, attempt = 1): Promise<FeedbackResponse> {
    const url = this.cfg.apiUrl || 'https://app.feedbacks.dev/api/feedback';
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
        this._fb_lg(`Attempt ${attempt} failed, retrying...`);
        await new Promise(r => setTimeout(r, 500 * attempt));
        return this._fb_sm(data, attempt + 1);
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Upload timed out. Check your connection and try again.');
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
      if (!encoded) throw new ScreenshotError('ENCODE_FAILED', 'Image exceeds 2.8 MB limit.');
      return encoded;
    } catch (error) {
      if (error instanceof ScreenshotError) throw error;
      throw new ScreenshotError('CAPTURE_FAILED', this._fb_em(error, 'Page capture failed.'), error);
    }
  }

  private async _fb_lcr(): Promise<CaptureRendererModule> {
    let rendererUrl: string;
    try {
      const feedbackUrl = new URL(this.cfg.apiUrl || 'https://app.feedbacks.dev/api/feedback', window.location.href);
      rendererUrl = new URL('/widget/capture.mjs', feedbackUrl.origin).href;
    } catch (error) {
      throw new ScreenshotError('RENDERER_LOAD_FAILED', 'Invalid renderer URL.', error);
    }

    let rendererPromise = captureRendererPromises.get(rendererUrl);
    if (!rendererPromise) {
      rendererPromise = import(rendererUrl) as Promise<CaptureRendererModule>;
      captureRendererPromises.set(rendererUrl, rendererPromise);
      rendererPromise.catch(() => captureRendererPromises.delete(rendererUrl));
    }
    try {
      const renderer = await rendererPromise;
      if (typeof renderer.captureVisibleViewport !== 'function') throw new Error('Missing renderer.');
      return renderer;
    } catch (error) {
      throw new ScreenshotError('RENDERER_LOAD_FAILED', this._fb_em(error, 'Renderer failed to load.'), error);
    }
  }

  private _fb_wst<T>(promise: Promise<T>, timeoutCode: ScreenshotErrorCode): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        reject(new ScreenshotError(timeoutCode, 'Capture timed out.'));
      }, SCREENSHOT_CAPTURE_TIMEOUT_MS);
      promise.then(
        value => { window.clearTimeout(timeout); resolve(value); },
        error => { window.clearTimeout(timeout); reject(error); },
      );
    });
  }

  private async _fb_esf(file: File): Promise<string> {
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
      throw new ScreenshotError('IMAGE_TYPE_UNSUPPORTED', 'Choose a PNG or JPG image.');
    }
    if (file.size > 12 * 1024 * 1024) {
      throw new ScreenshotError('IMAGE_TOO_LARGE', 'Image must be under 12 MB.');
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
        throw new ScreenshotError('IMAGE_DIMENSIONS_TOO_LARGE', 'Image exceeds 40MP limit.');
      }
      const encoded = this._fb_eis(source, width, height);
      if (!encoded) throw new ScreenshotError('IMAGE_TOO_LARGE', 'Image still too large after compression.');
      return encoded;
    } catch (error) {
      if (error instanceof ScreenshotError) throw error;
      throw new ScreenshotError('IMAGE_DECODE_FAILED', this._fb_em(error, 'Could not read image.'), error);
    } finally {
      cleanup();
    }
  }

  private dataUrlToBlob(dataUrl: string): Blob {
    const [header, payload] = dataUrl.split(',', 2);
    if (!header || !payload) throw new ScreenshotError('ENCODE_FAILED', 'Invalid image data.');
    const mime = /^data:([^;]+);base64$/.exec(header)?.[1] || 'image/jpeg';
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return new Blob([bytes], { type: mime });
  }

  private _fb_rsf(error: unknown): ScreenshotCaptureDiagnostic {
    const diagnostic = error instanceof ScreenshotError
      ? error
      : new ScreenshotError('CAPTURE_FAILED', this._fb_em(error, 'The page could not be captured.'), error);
    const detail = {
      code: diagnostic.code,
      message: diagnostic.message.slice(0, 240),
      renderer: 'snapdom' as const,
    };
    this.screenshotDiagnostic = detail;
    console.warn('[feedbacks.dev] Screenshot capture failed', detail);
    window.dispatchEvent(new CustomEvent('feedbacks:screenshot-error', { detail }));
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
    context.fillStyle = '#ffffff';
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
    } catch { this._fb_lg('Captcha load failed'); }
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
    if (loading) {
      btn.innerHTML = `<span class="fb-spinner"></span> Sending…`;
    } else {
      btn.textContent = this.cfg.submitButtonText || 'Send Feedback';
    }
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
    const body = container.querySelector('.fb-body');
    if (!body) return;
    const div = document.createElement('div');
    div.className = 'fb-error';
    div.setAttribute('role', 'alert');
    if (field) {
      const errorId = `fb-field-error-${field.id || 'field'}`;
      div.id = errorId;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', errorId);
    }
    div.textContent = message;
    body.insertBefore(div, body.firstChild);
    field?.focus();
  }

  private _fb_ss(container: HTMLElement, isModal: boolean): void {
    const title = this.cfg.successTitle || 'Thank you!';
    const desc = this.cfg.successDescription || 'Your feedback has been sent successfully.';

    const header = container.querySelector('.fb-header');
    const body = container.querySelector('.fb-body');
    const powered = container.querySelector('.fb-powered');
    if (header) header.remove();
    if (powered) powered.remove();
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
    if (this.cfg.debug) console.log('[Feedbacks]', msg);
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
