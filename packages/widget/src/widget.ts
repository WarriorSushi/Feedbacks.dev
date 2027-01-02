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
import { acquireOverlay, releaseOverlay, trapTab } from './overlay-coordinator';
import {
  getIdentifiedCustomer,
  installFlightRecorder,
  snapshotTelemetry,
} from './flight-recorder';

const doc = document;
const mk = <K extends keyof HTMLElementTagNameMap>(t: K, c?: string) => { const e = doc.createElement(t); if (c) e.className = c; return e; };
const on = (t: EventTarget, e: string, f: EventListenerOrEventListenerObject) => t.addEventListener(e, f);
const emit = (n: string, detail?: unknown) => dispatchEvent(new CustomEvent(n, { detail }));
const DEFAULT_API_URL = 'https://app.feedbacks.dev/api/feedback';
const HTML_ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => HTML_ESC[c] || c);

const STAR_SVG = '<svg viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
const CHECK_SVG = '<svg viewBox="0 0 24 24"><polyline points="6 12 10 16 18 8"/></svg>';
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
const btnIconSvg = (n?: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${ICON_PATHS[n || 'chat'] || ICON_PATHS.chat}"/></svg>`;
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

const CATS: Array<[CategoryType, string, string]> = [
  ['bug', '\u{1F41B}', 'Bug'],
  ['idea', '\u{1F4A1}', 'Idea'],
  ['praise', '\u{1F389}', 'Praise'],
  ['question', '\u{2753}', 'Question'],
];
const STAR_LABELS = ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'];

type WidgetRuntimeOptions = { manualPresentation?: boolean };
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
  annotateScreenshotCanvas?(canvas: HTMLCanvasElement): Promise<HTMLCanvasElement | null>;
};
type ScreenshotCaptureDiagnostic = { code: ScreenshotErrorCode; message: string; renderer: 'snapdom' };

class ScreenshotError extends Error {
  constructor(readonly code: ScreenshotErrorCode, message: string, _c?: unknown) { super(message); }
}

const captureRendererPromises = new Map<string, Promise<CaptureRendererModule>>();
const SCREENSHOT_CAPTURE_TIMEOUT_MS = 12_000;
let activeWidgetInstances = 0;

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
  private _fb_mo: MutationObserver | null = null;
  private _fb_mr: number | null = null;
  private _fb_sid: string | null = null;
  private _fb_bo: string | null = null;
  private _fb_mt = false;
  private _fb_ds = false;
  private manualPresentation: boolean;

  constructor(config: WidgetConfig, options: WidgetRuntimeOptions = {}) {
    this.cfg = { position: 'bottom-right', embedMode: 'modal', ...config };
    this.manualPresentation = options.manualPresentation === true;
    installFlightRecorder();
    if (doc.readyState === 'loading') on(doc, 'DOMContentLoaded', () => this._fb_su());
    else this._fb_su();
  }

  static init(config: WidgetConfig): FeedbacksWidget {
    return new FeedbacksWidget(config);
  }

  private _fb_su(): void {
    if (this._fb_ds) return;
    this._fb_mt = true;
    activeWidgetInstances += 1;
    if (!doc.getElementById('fb-widget-styles')) {
      this._fb_st = mk('style');
      this._fb_st.id = 'fb-widget-styles';
      this._fb_st.textContent = styles;
      doc.head.appendChild(this._fb_st);
    }
    window.addEventListener('feedbacks:open', this._fb_po);
    window.addEventListener(FEEDBACKS_CONFIG_UPDATE_EVENT, this.handleConfigUpdate);
    void this.initializeModules();
  }

  private _fb_po = (event: Event): void => {
    const pk = (event as CustomEvent<{ projectKey?: string }>).detail?.projectKey;
    if (!pk || pk === this.cfg.projectKey) this.open();
  };

  private handleConfigUpdate = (event: Event): void => {
    const detail = (event as CustomEvent<FeedbacksConfigUpdateEventDetail>).detail;
    if (!detail?.config || detail.projectKey !== this.cfg.projectKey) return;
    this.applyFeedbackConfiguration(detail.config, this.feedbackEnabled);
  };

  private applyFeedbackConfiguration(nextConfig: SavedWidgetConfig, feedbackEnabled: boolean): void {
    const had = this.feedbackEnabled;
    const moved = this.cfg.embedMode !== nextConfig.embedMode || this.cfg.target !== nextConfig.target;
    const keep = feedbackEnabled && !moved && this.hasActiveFeedbackDraft();
    if (had && !keep) this._fb_td();

    this.cfg = { ...this.cfg, ...nextConfig, projectKey: this.cfg.projectKey };
    if (!nextConfig.enableScreenshot) {
      this.screenshotData = null;
      this.screenshotDiagnostic = null;
    }
    this._fb_th();
    this.feedbackEnabled = feedbackEnabled;

    if (this.feedbackEnabled) {
      if (!had || !keep) this.setupFeedbackPresentation();
      else [this._fb_ln, this._fb_ic, this._fb_ov].forEach((el) => el && this._fb_at(el));
    }
  }

  private async initializeModules(): Promise<void> {
    const storage = this._fb_gs('localStorage');
    const cachedConfig = readCachedRemoteWidgetConfig(storage, this.cfg.projectKey);
    const cachedFeedbackEnabled = readCachedFeedbackEnabled(storage, this.cfg.projectKey);
    if (cachedConfig) this.cfg = { ...this.cfg, ...cachedConfig, projectKey: this.cfg.projectKey };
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
      this._fb_upd = new ProductUpdatesController(this.cfg, () => this._fb_io);
    }
  }

  private hasActiveFeedbackDraft(): boolean {
    if (this._fb_io) return true;
    for (const f of this._fb_ic?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input,textarea,select') || []) {
      if (f instanceof HTMLInputElement && /^(checkbox|radio)$/.test(f.type) ? f.checked : Boolean(f.value)) return true;
    }
    return false;
  }

  private _fb_sw(): void {
    this._fb_mo?.disconnect(); this._fb_mo = null;
    if (this._fb_mr !== null) { clearTimeout(this._fb_mr); this._fb_mr = null; }
  }

  private _fb_wi(): void {
    if (this._fb_ds || this.cfg.embedMode !== 'inline' || this._fb_mo || !doc.body || typeof MutationObserver === 'undefined') return;
    this._fb_mo = new MutationObserver(() => {
      if (this._fb_mr === null) this._fb_mr = window.setTimeout(() => {
        this._fb_mr = null;
        this._fb_ds || this.cfg.embedMode !== 'inline' ? this._fb_sw() : !this._fb_ic?.isConnected && this._fb_ri();
      }, 60);
    });
    this._fb_mo.observe(doc.body, { childList: true, subtree: true });
  }

  private _fb_td(): void {
    if (this._fb_ao !== null) { clearTimeout(this._fb_ao); this._fb_ao = null; }
    this._fb_sw();
    this.close();
    this._fb_ln?.remove();
    this._fb_ln = null;
    document.removeEventListener('click', this.handleDelegatedTriggerClick);
    this.triggerSelector = null;
    this._fb_ic?.remove();
    this._fb_ic = null;
    if (this._fb_kd) { doc.removeEventListener('keydown', this._fb_kd); this._fb_kd = null; }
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
    const m = this.cfg.embedMode;
    if (m === 'inline') this._fb_ri();
    else if (m === 'trigger') this._fb_tr();
    else this._fb_rl();

    if (this.cfg.openOnKey) {
      const parts = this.cfg.openOnKey.toLowerCase().split('+'), key = parts.pop()!;
      this._fb_kd = (e) => {
        if ((!parts.includes('shift') || e.shiftKey) && (!parts.includes('ctrl') || e.ctrlKey) && (!parts.includes('alt') || e.altKey) && e.key.toLowerCase() === key) {
          e.preventDefault();
          this._fb_io ? this.close() : this.open();
        }
      };
      on(doc, 'keydown', this._fb_kd as EventListener);
    }

    if (this.cfg.openAfterMs && this.cfg.openAfterMs > 0) {
      this._fb_ao = window.setTimeout(() => {
        this._fb_ao = null;
        if (!this._fb_io && !this._fb_ds) this.open();
      }, this.cfg.openAfterMs);
    }
  }

  private async loadBootstrap(): Promise<WidgetBootstrapResponse | null> {
    const url = new URL('/api/widget/bootstrap', this.cfg.apiUrl || DEFAULT_API_URL);
    url.search = `projectKey=${encodeURIComponent(this.cfg.projectKey)}&runtimeVersion=2.0.0`;
    const ctrl = new AbortController();
    this._fb_bc = ctrl;
    const t = setTimeout(() => ctrl.abort(), 4_000);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      if (!r.ok) return null;
      const p = await r.json() as Partial<WidgetBootstrapResponse> | null;
      return p && typeof p.modules?.feedback === 'boolean' && p.feedbackConfig && typeof p.feedbackConfig === 'object'
        ? (p as WidgetBootstrapResponse)
        : null;
    } catch {
      return null;
    } finally {
      clearTimeout(t);
      if (this._fb_bc === ctrl) this._fb_bc = null;
    }
  }

  private _fb_gs(kind: 'localStorage' | 'sessionStorage'): Storage | null {
    try { return window[kind]; } catch { return null; }
  }

  private _fb_th(): void {
    const color = this.cfg.primaryColor || '#346BCB';
    const lightPrimary = isLightColor(color);
    const rgb = parseHexRGB(color);
    const p = this.cfg.stylePreset || 'rounded';
    const bg = this.cfg.backgroundColor || (p === 'dark' ? '#262b38' : p === 'terminal' ? '#1c2026' : p === 'editorial' ? '#f4f3ec' : undefined);
    const surfaceRgb = (bg && parseHexRGB(bg)) || [250, 249, 245];
    const darkSurface = relLum(surfaceRgb) <= 0.2;
    const tv: Record<string, string> = {
      '--fb-primary': color,
      '--fb-primary-hover': darkenHex(color),
      '--fb-primary-fg': lightPrimary ? '#111827' : '#faf9f5',
      '--fb-pink': darkSurface ? '#f386a1' : '#d94d73',
      '--fb-dev': darkSurface ? '#f8f8f2' : '#111827',
    };
    try {
      const hf = getComputedStyle(doc.body).fontFamily;
      if (hf && !/^['"]?(times|georgia)\b/i.test(hf)) tv['--fb-font'] = hf;
    } catch { /* ignore */ }
    const fs = this.cfg.fontStyle || (p === 'terminal' ? 'mono' : p === 'editorial' ? 'serif' : undefined);
    if (fs === 'mono') tv['--fb-font'] = 'ui-monospace,SFMono-Regular,Menlo,monospace';
    else if (fs === 'serif') tv['--fb-font'] = "Georgia,'Times New Roman',serif";
    else if (fs === 'sans') tv['--fb-font'] = 'system-ui,-apple-system,sans-serif';
    if (rgb) {
      tv['--fb-primary-rgb'] = rgb.join(', ');
      tv['--fb-accent-text'] = accentFor(rgb, surfaceRgb);
      tv['--fb-soft-bg'] = rgbToHex(mixRgb(rgb, surfaceRgb, 0.86));
    }
    const RADII: Record<string, [number, number]> = { sharp: [0, 0], terminal: [0, 0], dark: [10, 6], editorial: [1, 1], 'ultra-minimal': [2, 2], minimal: [6, 4], glass: [16, 10] };
    const pr = RADII[p];
    if (pr) { tv['--fb-radius'] = `${pr[0]}px`; tv['--fb-radius-sm'] = `${pr[1]}px`; }
    if (typeof this.cfg.borderRadiusPx === 'number') {
      const r = Math.max(0, Math.min(28, Math.round(this.cfg.borderRadiusPx)));
      tv['--fb-radius'] = `${r}px`;
      tv['--fb-radius-sm'] = `${Math.max(0, Math.round(r * 0.65))}px`;
    }
    if (!lightPrimary && darkSurface) tv['--fb-primary-border'] = 'rgba(250,249,245,0.28)';
    if (bg) {
      tv['--fb-bg'] = p === 'glass' ? `rgba(${surfaceRgb.join(',')},0.84)` : bg;
      if (darkSurface) {
        Object.assign(tv, {
          '--fb-text': '#f8f8f2',
          '--fb-text-muted': 'rgba(248,248,242,0.72)',
          '--fb-border': p === 'terminal' ? 'rgba(56,189,248,0.28)' : p === 'sharp' ? 'rgba(250,249,245,0.34)' : 'rgba(250,249,245,0.18)',
          '--fb-bg-secondary': 'rgba(250,249,245,0.06)',
          '--fb-error-bg': 'rgba(239,68,68,0.14)',
          '--fb-error-border': 'rgba(239,68,68,0.45)',
          '--fb-error-text': '#fca5a5',
        });
      } else if (p === 'editorial') tv['--fb-border'] = '#d6d3c7';
      else if (p === 'sharp') tv['--fb-border'] = '#1e1e1e';
    } else if (p === 'sharp') tv['--fb-border'] = '#1e1e1e';
    else if (p === 'ultra-minimal') tv['--fb-border'] = '#e6e5df';
    else if (p === 'glass') { tv['--fb-bg'] = 'rgba(250,249,245,0.84)'; tv['--fb-border'] = 'rgba(250,249,245,0.6)'; }
    if (this.cfg.modalWidth) tv['--fb-modal-width'] = `${this.cfg.modalWidth}px`;
    this._fb_tv = tv;
  }

  private _fb_at(el: HTMLElement): void {
    for (const k of '--fb-bg --fb-bg-secondary --fb-text --fb-text-muted --fb-border --fb-radius --fb-radius-sm --fb-font --fb-modal-width --fb-accent-text --fb-soft-bg --fb-primary-border --fb-pink --fb-dev --fb-error-bg --fb-error-border --fb-error-text'.split(' ')) {
      el.style.removeProperty(k);
    }
    for (const [k, v] of Object.entries(this._fb_tv)) el.style.setProperty(k, v);
  }

  private _fb_rl(): void {
    const pos = this.cfg.position || 'bottom-right';
    const bs = this.cfg.embedMode === 'sidebar-tab' ? 'edge-tab' : (this.cfg.buttonStyle || 'pill');
    const btn = mk('button', `fb-r fb-launcher fb-pos-${pos} fb-btn-${bs}`);
    this._fb_ln = btn;
    const label = this.cfg.buttonText ?? 'Feedback';
    const bi = this.cfg.buttonIcon || 'chat';
    btn.innerHTML = bs === 'icon'
      ? btnIconSvg(bi === 'none' ? 'chat' : bi)
      : bi === 'none'
        ? `<span>${esc(label)}</span>`
        : `${btnIconSvg(bi)}<span>${esc(label)}</span>`;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('aria-haspopup', 'dialog');
    if (bs === 'icon') btn.title = label;
    btn.dataset.feedbacksCaptureExclude = 'true';
    btn.onclick = () => this.open(btn);
    this._fb_at(btn);
    doc.body.append(btn);
  }

  private _fb_tr(): void {
    const sel = this.cfg.target || '[data-feedbacks-trigger]';
    try { doc.querySelector(sel); } catch { return; }
    this.triggerSelector = sel;
    document.addEventListener('click', this.handleDelegatedTriggerClick);
  }

  private _fb_ri(): void {
    this._fb_wi();
    let target: HTMLElement | null = null;
    try { if (this.cfg.target) target = doc.querySelector<HTMLElement>(this.cfg.target); } catch { /* ignore */ }
    if (!target) {
      if (!this._fb_mh?.isConnected) {
        this._fb_mh = Array.from(doc.querySelectorAll<HTMLElement>('[data-feedbacks-host]'))
          .find((el) => el.dataset.feedbacksHost === this.cfg.projectKey) || null;
      }
      target = this._fb_mh;
    }
    if (!target || (this._fb_ic?.isConnected && target.contains(this._fb_ic))) return;
    const c = mk('div', `fb-r fb-inline fb-p-${this.cfg.stylePreset || 'rounded'}${this.cfg.density && this.cfg.density !== 'default' ? ` fb-d-${this.cfg.density}` : ''}`);
    this._fb_ic = c;
    c.dataset.feedbacksCaptureExclude = 'true';
    c.innerHTML = this._fb_bf(false);
    this._fb_at(c);
    target.replaceChildren(c);
    this._fb_bn(c, false);
    void this._fb_rc(c, false);
  }

  open(opener?: HTMLElement | null): void {
    if (!this.feedbackEnabled) return;
    if (this._fb_upd?.isOpen()) this._fb_upd.closeUpdates();
    if (this._fb_io) return;
    acquireOverlay(this, 'feedback', () => this.close());
    this._fb_io = true;
    this._fb_ln?.classList.add('fb-open');
    this._fb_lf = opener && opener.isConnected ? opener : (doc.activeElement as HTMLElement | null);

    const mode = this.cfg.embedMode || 'modal';
    const pos = this.cfg.position || 'bottom-right';
    const isDr = mode === 'drawer' || mode === 'sidebar-tab';
    const isPop = mode === 'popover';
    const isL = pos.endsWith('left');

    const ov = mk('div', `fb-r fb-overlay fb-p-${this.cfg.stylePreset || 'rounded'}${this.cfg.density && this.cfg.density !== 'default' ? ` fb-d-${this.cfg.density}` : ''}${isDr ? ` fb-od${isL ? ' fb-odl' : ''}` : isPop ? ` fb-op ${pos.startsWith('top') ? 'fb-opt' : 'fb-opb'} ${isL ? 'fb-opl' : 'fb-opr'}` : ''}`);
    this._fb_ov = ov;
    ov.dataset.feedbacksCaptureExclude = 'true';
    ov.onclick = (e) => { if (e.target === ov) this.close(); };

    const modal = mk('div', `fb-modal${isDr ? ' fb-pd' : isPop ? ' fb-pp' : ''}`);
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', String(!isPop));
    modal.setAttribute('aria-label', this.cfg.formTitle || 'Send Feedback');
    modal.innerHTML = this._fb_bf(true);
    if (this.cfg.scale && this.cfg.scale !== 1) modal.style.transform = `scale(${this.cfg.scale})`;

    ov.append(modal);
    this._fb_at(ov);
    doc.body.append(ov);
    if (!isPop) { this._fb_bo = doc.body.style.overflow; doc.body.style.overflow = 'hidden'; }

    requestAnimationFrame(() => ov.classList.add('fb-visible'));
    on(modal, 'keydown', (e) => trapTab(e as KeyboardEvent, modal));
    setTimeout(() => modal.querySelector<HTMLTextAreaElement>('.fb-textarea')?.focus(), 100);

    this._fb_esc = (e) => { if (e.key === 'Escape') this.close(); };
    on(doc, 'keydown', this._fb_esc as EventListener);

    this._fb_bn(modal, true);
    void this._fb_rc(modal, true);
  }

  close(): void {
    releaseOverlay(this);
    if (this._fb_stmr !== null) { clearTimeout(this._fb_stmr); this._fb_stmr = null; }
    this._fb_sctl?.abort();
    this._fb_sctl = null;
    this.screenshotData = null;
    this.screenshotDiagnostic = null;
    if (this._fb_esc) { doc.removeEventListener('keydown', this._fb_esc); this._fb_esc = null; }
    if (!this._fb_io || !this._fb_ov) return;
    this._fb_io = false;
    this._fb_ln?.classList.remove('fb-open');
    const ov = this._fb_ov;
    ov.classList.remove('fb-visible');
    setTimeout(() => ov.remove(), 300);
    this._fb_ov = null;
    if (this._fb_bo !== null) { doc.body.style.overflow = this._fb_bo; this._fb_bo = null; }
    if (this._fb_lf?.isConnected && this._fb_lf.focus) this._fb_lf.focus();
    else this._fb_ln?.focus();
  }

  private _fb_bf(isModal: boolean): string {
    const t = this.cfg, id = isModal ? 'm' : 'i';
    const cats = t.enableType !== false ? `<div class="fb-field"><label class="fb-label">Category</label><div class="fb-categories" role="radiogroup" aria-label="Feedback category">${CATS.map(([c, ic, lb]) => `<button type="button" class="fb-cat-btn" data-cat="${c}" role="radio" aria-checked="false" aria-label="${lb}"><span class="fb-cat-icon">${ic}</span>${lb}</button>`).join('')}</div></div>` : '';
    const stars = t.enableRating !== false ? `<div class="fb-field"><label class="fb-label">Rating</label><div class="fb-stars" role="radiogroup" aria-label="Rating">${[1,2,3,4,5].map((n) => `<button type="button" class="fb-star" data-val="${n}" role="radio" aria-checked="false" aria-label="${n} star${n>1?'s':''}">${STAR_SVG}</button>`).join('')}<span class="fb-star-label"></span></div></div>` : '';
    const shot = t.enableScreenshot ? `<div class="fb-field"><div class="fb-screenshot-row"><button type="button" class="fb-btn-sm fb-capture-btn">\u{1F4F8} Capture screenshot</button><button type="button" class="fb-btn-sm fb-choose-screenshot-btn">Choose image</button><input id="fb-screenshot-${id}" type="file" class="fb-screenshot-input" accept="image/png,image/jpeg,image/webp" tabindex="-1" aria-hidden="true"/><span class="fb-screenshot-badge" role="status" aria-live="polite"></span></div><span class="fb-help">Captures page or upload PNG/JPG/WebP.${t.screenshotRequired ? ' Required.' : ''}</span></div>` : '';
    const att = t.enableAttachment ? `<div class="fb-field"><label for="fb-file-${id}" class="fb-label">Attachment (optional)</label><input id="fb-file-${id}" type="file" class="fb-file-input" accept="image/png,image/jpeg,image/webp"/><span class="fb-help">PNG/JPG/WebP, max ${t.attachmentMaxMB || 5} MB</span></div>` : '';
    const cap = t.requireCaptcha ? `<div class="fb-field"><div class="fb-captcha" id="fb-captcha-${id}"></div></div>` : '';
    const ea = t.headerArt || 'rocket';
    const art = ea === 'custom' && t.headerArtUrl
      ? `<div class="fb-art"><img src="${esc(t.headerArtUrl)}" alt=""/></div>`
      : ea !== 'none' && ART_CFG[ea]
        ? `<div class="fb-art" aria-hidden="true"><svg viewBox="0 0 24 24" fill="${ea === 'spark' ? '#346BCB' : 'none'}" stroke="${ART_CFG[ea][0]}" stroke-width="2"><path d="${ART_CFG[ea][1]}"/></svg></div>`
        : '';
    const cfs = (t.customFields || []).slice(0, 3).map((f) => {
      const fid = `fb-cf-${id}-${esc(f.id)}`, req = f.required ? ' required' : '', lbl = `${esc(f.label)}${f.required ? ' *' : ''}`;
      if (f.type === 'checkbox') return `<div class="fb-field"><label class="fb-cf-chk"><input id="${fid}" type="checkbox" class="fb-cf" data-cf="${esc(f.id)}"${req}/><span>${lbl}</span></label></div>`;
      if (f.type === 'select' && f.options?.length) return `<div class="fb-field"><label for="${fid}" class="fb-label">${lbl}</label><select id="${fid}" class="fb-input fb-cf" data-cf="${esc(f.id)}"${req}><option value="">Select...</option>${f.options.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select></div>`;
      return `<div class="fb-field"><label for="${fid}" class="fb-label">${lbl}</label><input id="${fid}" type="text" class="fb-input fb-cf" data-cf="${esc(f.id)}" placeholder="${esc(f.placeholder || '')}" maxlength="200"${req}/></div>`;
    }).join('');
    const pwr = t.showPoweredBy !== false ? '<div class="fb-powered"><span>Powered by</span> <a href="https://www.feedbacks.dev/?utm_source=widget&utm_medium=powered_by" target="_blank" rel="noopener noreferrer"><span class="fb-b-p">feedbacks</span><span class="fb-b-d">.dev</span></a></div>' : '';
    return `<div class="fb-header">${art}<div class="fb-header-text"><h3 class="fb-title">${esc(t.formTitle || 'Send Feedback')}</h3><p class="fb-subtitle">${esc(t.formSubtitle || 'Share your thoughts')}</p></div>${isModal ? '<button type="button" class="fb-close" aria-label="Close">&times;</button>' : ''}</div><div class="fb-body"><form class="fb-form" novalidate>${cats}<div class="fb-field"><label for="fb-msg-${id}" class="fb-label">${esc(t.messageLabel || 'Your feedback')} *</label><textarea id="fb-msg-${id}" class="fb-textarea" placeholder="${esc(t.messagePlaceholder || "What's on your mind?")}" required minlength="2" maxlength="2000"></textarea><span class="fb-char-count">0 / 2,000</span><div class="fb-similar" hidden aria-live="polite"></div></div>${cfs}${stars}<div class="fb-field"><label for="fb-email-${id}" class="fb-label">${esc(t.emailLabel || 'Email')} ${t.requireEmail ? '*' : '(optional)'}</label><input id="fb-email-${id}" type="email" class="fb-input" placeholder="you@example.com"${t.requireEmail ? ' required' : ''}/></div>${shot}${att}<input type="text" name="fb_hp" class="fb-hp" autocomplete="off" tabindex="-1" aria-hidden="true"/>${cap}<div class="fb-actions">${isModal ? `<button type="button" class="fb-btn-cancel">${esc(t.cancelButtonText || 'Cancel')}</button>` : ''}<button type="submit" class="fb-btn-submit">${esc(t.submitButtonText || 'Send Feedback')}</button></div></form></div>${pwr}`;
  }

  private _fb_bn(container: HTMLElement, isModal: boolean): void {
    const q = <T extends HTMLElement = HTMLElement>(s: string) => container.querySelector<T>(s);
    const imgErr = q('.fb-art img');
    if (imgErr) on(imgErr, 'error', (e) => {
      const parent = (e.currentTarget as HTMLElement).parentElement;
      if (parent) parent.style.display = 'none';
    });
    const id = isModal ? 'm' : 'i';
    const form = q<HTMLFormElement>('.fb-form')!;
    const textarea = q<HTMLTextAreaElement>(`#fb-msg-${id}`)!;
    const emailInput = q<HTMLInputElement>(`#fb-email-${id}`)!;
    const charCount = q('.fb-char-count')!;
    const submitBtn = q<HTMLButtonElement>('.fb-btn-submit')!;
    const captureBtn = q<HTMLButtonElement>('.fb-capture-btn');
    const chooseScreenshotBtn = q<HTMLButtonElement>('.fb-choose-screenshot-btn');
    const screenshotInput = q<HTMLInputElement>(`#fb-screenshot-${id}`);
    const screenshotBadge = q('.fb-screenshot-badge');
    const fileInput = q<HTMLInputElement>(`#fb-file-${id}`);
    const cfEls = form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('.fb-cf');
    const draftStorage = this._fb_gs('sessionStorage');
    const draftKey = `feedbacks:draft:${this.cfg.projectKey}`;
    let restoredDraft: { message?: string; email?: string; category?: CategoryType; rating?: number; customFields?: Record<string, string | boolean> } = {};
    try { restoredDraft = JSON.parse(draftStorage?.getItem(draftKey) || '{}'); } catch { restoredDraft = {}; }
    if (typeof restoredDraft.message === 'string') textarea.value = restoredDraft.message.slice(0, 2000);
    if (emailInput && typeof restoredDraft.email === 'string') emailInput.value = restoredDraft.email.slice(0, 320);
    if (restoredDraft.customFields && typeof restoredDraft.customFields === 'object') {
      for (const el of cfEls) {
        const key = el.dataset.cf;
        if (!key || !(key in restoredDraft.customFields)) continue;
        const val = restoredDraft.customFields[key];
        if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = Boolean(val);
        else if (typeof val === 'string') el.value = val;
      }
    }
    const readCf = () => {
      const cf: Record<string, string | boolean> = {};
      for (const el of cfEls) {
        const key = el.dataset.cf;
        if (!key) continue;
        if (el instanceof HTMLInputElement && el.type === 'checkbox') cf[key] = el.checked;
        else if (el.value) cf[key] = el.value.slice(0, 200);
      }
      return Object.keys(cf).length ? cf : undefined;
    };
    const persistDraft = () => {
      try {
        draftStorage?.setItem(draftKey, JSON.stringify({
          message: textarea.value,
          email: emailInput?.value || '',
          category: this.selectedCategory || undefined,
          rating: this._fb_sr || undefined,
          customFields: readCf(),
        }));
      } catch { /* ignore */ }
    };
    cfEls.forEach((el) => {
      const fn = () => { this._fb_ce(el); persistDraft(); };
      on(el, 'input', fn);
      on(el, 'change', fn);
    });

    const closeBtn = q('.fb-close'), cancelBtn = q('.fb-btn-cancel');
    if (closeBtn) on(closeBtn, 'click', () => this.close());
    if (cancelBtn) on(cancelBtn, 'click', () => this.close());

    const similarBox = q('.fb-similar');
    const votedSimilar = new Set<string>();
    const similarBase = new URL('/api/widget/similar', this.cfg.apiUrl || DEFAULT_API_URL).toString();
    const hideSim = () => { if (similarBox) { similarBox.hidden = true; similarBox.innerHTML = ''; } };
    const lookupSimilar = (text: string) => {
      if (!similarBox) return;
      if (this._fb_stmr !== null) clearTimeout(this._fb_stmr);
      this._fb_sctl?.abort();
      if (text.length < 8) { hideSim(); return; }
      this._fb_stmr = window.setTimeout(async () => {
        const ctrl = new AbortController();
        this._fb_sctl = ctrl;
        try {
          const res = await fetch(`${similarBase}?apiKey=${encodeURIComponent(this.cfg.projectKey)}&q=${encodeURIComponent(text.slice(0, 180))}`, { signal: ctrl.signal });
          if (!res.ok) return;
          const matches = ((await res.json()) as { matches?: Array<{ id: string; message: string; vote_count: number }> }).matches || [];
          if (!matches.length) { hideSim(); return; }
          similarBox.hidden = false;
          similarBox.innerHTML = `<div class="fb-sim-hd">Already requested? +1</div>` + matches.map((m) => {
            const done = votedSimilar.has(m.id);
            return `<div class="fb-sim-row"><span class="fb-sim-txt">${esc(m.message)}</span><button type="button" class="fb-sim-btn" data-id="${esc(m.id)}" ${done ? 'disabled' : ''}>${done ? 'Voted' : `+1 (${m.vote_count})`}</button></div>`;
          }).join('');
          similarBox.querySelectorAll<HTMLButtonElement>('.fb-sim-btn').forEach((btn) => {
            btn.onclick = async () => {
              const fid = btn.dataset.id;
              if (!fid || votedSimilar.has(fid)) return;
              const prev = btn.textContent || '+1 Me too';
              btn.disabled = true;
              btn.textContent = 'Voting...';
              try {
                const vr = await fetch(similarBase, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ apiKey: this.cfg.projectKey, feedbackId: fid, customer: getIdentifiedCustomer() || undefined }),
                });
                const vj = await vr.json().catch(() => null) as { vote_count?: number } | null;
                if (vr.ok) { votedSimilar.add(fid); btn.textContent = `Voted (${vj?.vote_count ?? '+1'})`; }
                else { btn.disabled = false; btn.textContent = prev; }
              } catch { btn.disabled = false; btn.textContent = prev; }
            };
          });
        } catch { /* ignore */ }
      }, 350);
    };

    const updCount = () => {
      const len = textarea.value.length;
      charCount.textContent = `${len.toLocaleString()} / 2,000`;
      charCount.className = 'fb-char-count' + (len > 1950 ? ' fb-char-danger' : len > 1800 ? ' fb-char-warn' : '');
    };
    updCount();
    on(textarea, 'input', () => { this._fb_ce(textarea); updCount(); persistDraft(); lookupSimilar(textarea.value.trim()); });
    if (emailInput) on(emailInput, 'input', () => { this._fb_ce(emailInput); persistDraft(); });

    this.selectedCategory = CATS.some(([c]) => c === restoredDraft.category)
      ? restoredDraft.category as CategoryType
      : 'idea';
    const catBtns = container.querySelectorAll<HTMLElement>('.fb-cat-btn');
    const syncCats = () => catBtns.forEach((b) => {
      const on = b.dataset.cat === this.selectedCategory;
      b.classList.toggle('fb-active', on);
      b.setAttribute('aria-checked', String(on));
    });
    syncCats();
    catBtns.forEach((btn) => on(btn, 'click', () => {
      const cat = btn.dataset.cat as CategoryType;
      this.selectedCategory = this.selectedCategory === cat ? '' : cat;
      syncCats();
      persistDraft();
    }));

    this._fb_sr = Number.isInteger(restoredDraft.rating) && Number(restoredDraft.rating) >= 1 && Number(restoredDraft.rating) <= 5 ? Number(restoredDraft.rating) : 0;
    this._fb_hr = 0;
    const starLabel = q('.fb-star-label'), starBtns = container.querySelectorAll<HTMLElement>('.fb-star');
    const updStars = () => {
      const d = this._fb_hr || this._fb_sr;
      starBtns.forEach((s) => {
        const v = Number(s.dataset.val || 0);
        const svg = s.querySelector('svg path') as SVGPathElement | null;
        if (svg) svg.className.baseVal = v <= d ? (this._fb_hr ? 'fb-star-hover' : 'fb-star-filled') : 'fb-star-empty';
        s.setAttribute('aria-checked', String(v === this._fb_sr));
      });
      if (starLabel) starLabel.textContent = STAR_LABELS[d] || '';
    };
    starBtns.forEach((s) => {
      const v = Number(s.dataset.val || 0);
      s.onclick = () => { this._fb_sr = this._fb_sr === v ? 0 : v; this._fb_hr = 0; updStars(); persistDraft(); };
      s.onmouseenter = () => { this._fb_hr = v; updStars(); };
      s.onmouseleave = () => { this._fb_hr = 0; updStars(); };
    });
    updStars();

    const setBusy = (on: boolean) => { if (captureBtn) captureBtn.disabled = on; if (chooseScreenshotBtn) chooseScreenshotBtn.disabled = on; };
    const setShotBadge = (msg: string, tone: 'success' | 'error' | 'muted', title = '') => {
      if (!screenshotBadge) return;
      screenshotBadge.textContent = msg;
      screenshotBadge.className = `fb-screenshot-badge ${tone === 'success' ? 'fb-screenshot-success' : tone === 'error' ? 'fb-screenshot-error' : 'fb-screenshot-muted'}`;
      screenshotBadge.title = title;
    };
    if (captureBtn) on(captureBtn, 'click', async () => {
      setBusy(true);
      captureBtn.textContent = 'Capturing...';
      setShotBadge('Capturing...', 'muted');
      try {
        const shot = await this._fb_cs();
        if (shot) {
          this.screenshotData = shot;
          this.screenshotDiagnostic = null;
          setShotBadge('Screenshot ready', 'success');
        } else {
          setShotBadge('', 'muted');
        }
      } catch (e) {
        const d = this._fb_rsf(e), c = d.code, m = d.message;
        setShotBadge(`${c === 'RENDERER_LOAD_FAILED' ? 'Blocked by CSP' : /security|taint|cross-origin/i.test(m) ? 'Cross-origin blocked' : c === 'CAPTURE_TIMEOUT' ? 'Timed out' : 'Unavailable'}. Choose image.`, 'error', `${c}: ${m}`);
      }
      setBusy(false);
      captureBtn.textContent = '\u{1F4F8} Capture screenshot';
    });
    if (chooseScreenshotBtn) on(chooseScreenshotBtn, 'click', () => screenshotInput?.click());
    if (screenshotInput) on(screenshotInput, 'change', async () => {
      const img = screenshotInput.files?.[0];
      if (!img) return;
      setBusy(true);
      setShotBadge('Loading...', 'muted');
      try {
        this.screenshotData = await this._fb_esf(img);
        setShotBadge('Screenshot ready', 'success');
      } catch (e) {
        const d = this._fb_rsf(e);
        this.screenshotData = null;
        setShotBadge(`Invalid image (${d.code}).`, 'error', d.message);
      } finally {
        screenshotInput.value = '';
        setBusy(false);
      }
    });

    const err = (msg: string, field?: HTMLElement | null, onRetry?: () => void) => this._fb_se(container, msg, field, onRetry);
    on(form, 'submit', async (e) => {
      e.preventDefault();
      if (form.querySelector<HTMLInputElement>('[name="fb_hp"]')?.value) return;

      const message = textarea.value.trim();
      const email = emailInput?.value.trim() || '';
      if (message.length < 2) return err('Min 2 chars.', textarea);
      if (message.length > 2000) return err('Max 2,000 chars.', textarea);
      if (this.cfg.requireEmail && !email) return err('Email required.', emailInput);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('Invalid email.', emailInput);
      if (this.cfg.screenshotRequired && !this.screenshotData) {
        return err('Screenshot: capture the page or choose an image before sending.', captureBtn || chooseScreenshotBtn);
      }
      if (!this.cfg.projectKey) return err('Missing key.');
      if (navigator.onLine === false) return err('Offline. Draft saved.');

      const customFields: Record<string, string | boolean> = {};
      for (const el of cfEls) {
        const key = el.dataset.cf;
        if (!key) continue;
        const label = (this.cfg.customFields || []).find((f) => f.id === key)?.label || 'Required field';
        if (el instanceof HTMLInputElement && el.type === 'checkbox') {
          if (el.required && !el.checked) return err(`${label}: required.`, el);
          customFields[key] = el.checked;
        } else {
          const val = el.value.trim();
          if (el.required && !val) return err(`${label}: required.`, el);
          if (val) customFields[key] = val.slice(0, 200);
        }
      }

      const captchaToken = q<HTMLInputElement>(`#fb-captcha-token-${id}`)?.value || '';
      if (this.cfg.requireCaptcha && !captchaToken) return err('Complete the captcha.');

      const file = fileInput?.files?.[0];
      if (file) {
        const maxMB = this.cfg.attachmentMaxMB || 5;
        const allowed: string[] = (this.cfg.allowedAttachmentMimes || ['image/png', 'image/jpeg', 'image/webp']).filter((t) => /^image\/(png|jpeg|webp)$/.test(t));
        if (!allowed.includes(file.type)) return err('PNG/JPG/WebP only.', fileInput);
        if (file.size > maxMB * 1048576) return err(`Under ${maxMB} MB.`, fileInput);
      }

      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="fb-spinner"></span> Sending...';

      try {
        const customer = getIdentifiedCustomer();
        const data: FeedbackData = {
          apiKey: this.cfg.projectKey,
          submissionId: (this._fb_sid ||= crypto.randomUUID?.() || null) || undefined,
          submissionContext: this.cfg.submissionContext,
          message,
          email: (email || customer?.email || '') || undefined,
          url: sanitizeFeedbackPageUrl(location.href),
          userAgent: navigator.userAgent,
          type: this.selectedCategory || undefined,
          rating: this._fb_sr || undefined,
          telemetry: snapshotTelemetry(),
          customer: customer || undefined,
          customFields: Object.keys(customFields).length ? customFields : undefined,
          screenshotCaptureErrorCode: this.screenshotDiagnostic?.code,
          screenshotCaptureErrorMessage: this.screenshotDiagnostic?.message,
          screenshotCaptureRenderer: this.screenshotDiagnostic?.renderer,
          turnstileToken: this.cfg.captchaProvider === 'turnstile' ? captchaToken || undefined : undefined,
          hcaptchaToken: this.cfg.captchaProvider === 'hcaptcha' ? captchaToken || undefined : undefined,
        };
        let response: FeedbackResponse;
        if (file || this.screenshotData) {
          const fd = new FormData();
          for (const [k, v] of Object.entries(data)) if (v !== undefined) fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
          if (this.screenshotData) fd.append('screenshot', this.dataUrlToBlob(this.screenshotData), 'screenshot.jpg');
          if (file) fd.append('attachment', file);
          response = await this._fb_sm(fd);
        } else {
          response = await this._fb_sm(data);
        }

        emit('feedbacks:submitted', { id: response.id, submissionContext: this.cfg.submissionContext });
        this._fb_sid = null;
        draftStorage?.removeItem(draftKey);
        this.screenshotData = null;
        this.screenshotDiagnostic = null;
        this._fb_ss(container, isModal);
      } catch (ex) {
        persistDraft();
        const raw = ex instanceof Error ? ex.message : 'Send failed.', tr = (ex as { retriable?: boolean })?.retriable || ex instanceof TypeError || /time|net|off/i.test(raw);
        submitBtn.disabled = false; submitBtn.textContent = this.cfg.submitButtonText || 'Send Feedback';
        err(tr ? `${raw} Draft saved.` : raw, null, tr ? () => (form.requestSubmit ? form.requestSubmit() : submitBtn.click()) : undefined);
      }
    });
  }

  private async _fb_sm(data: FeedbackData | FormData, attempt = 1): Promise<FeedbackResponse> {
    const isForm = data instanceof FormData, ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), isForm ? 20_000 : 8_000);
    try {
      const res = await fetch(this.cfg.apiUrl || DEFAULT_API_URL, {
        method: 'POST',
        headers: isForm ? undefined : { 'Content-Type': 'application/json' },
        body: isForm ? data : JSON.stringify(data),
        signal: ctrl.signal,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const err = new Error(json?.error || json?.message || `HTTP ${res.status}`) as Error & { retriable?: boolean };
        err.retriable = res.status === 408 || res.status === 429 || res.status >= 500;
        throw err;
      }
      return json as FeedbackResponse;
    } catch (err) {
      const retriable = (err as Error & { retriable?: boolean })?.retriable || err instanceof TypeError || (err instanceof DOMException && err.name === 'AbortError');
      if (attempt < 3 && retriable) {
        await new Promise((r) => setTimeout(r, 500 * attempt));
        return this._fb_sm(data, attempt + 1);
      }
      if (err instanceof DOMException && err.name === 'AbortError') throw new Error('Upload timed out.');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  private async _fb_cs(): Promise<string> {
    try {
      const renderer = await this._fb_wst(this._fb_lcr(), 'RENDERER_LOAD_FAILED');
      const rawCanvas = await this._fb_wst(renderer.captureVisibleViewport(doc.documentElement), 'CAPTURE_TIMEOUT');
      const canvas = typeof renderer.annotateScreenshotCanvas === 'function'
        ? await renderer.annotateScreenshotCanvas(rawCanvas)
        : rawCanvas;
      if (!canvas) return '';
      const encoded = this._fb_eis(canvas, canvas.width, canvas.height);
      if (!encoded) throw new ScreenshotError('ENCODE_FAILED', 'Over 2.8 MB');
      return encoded;
    } catch (e) {
      if (e instanceof ScreenshotError) throw e;
      throw new ScreenshotError('CAPTURE_FAILED', e instanceof Error && e.message ? e.message : 'Capture failed.', e);
    }
  }

  private async _fb_lcr(): Promise<CaptureRendererModule> {
    let rendererUrl: string;
    try {
      rendererUrl = new URL('/widget/capture.mjs', new URL(this.cfg.apiUrl || DEFAULT_API_URL, location.href).origin).href;
    } catch (e) {
      throw new ScreenshotError('RENDERER_LOAD_FAILED', 'Bad URL', e);
    }
    let p = captureRendererPromises.get(rendererUrl);
    if (!p) {
      p = import(rendererUrl) as Promise<CaptureRendererModule>;
      captureRendererPromises.set(rendererUrl, p);
      p.catch(() => captureRendererPromises.delete(rendererUrl));
    }
    try {
      const r = await p;
      if (typeof r.captureVisibleViewport !== 'function') throw new Error('Missing');
      return r;
    } catch (e) {
      throw new ScreenshotError('RENDERER_LOAD_FAILED', e instanceof Error && e.message ? e.message : 'Load failed', e);
    }
  }

  private _fb_wst<T>(promise: Promise<T>, code: ScreenshotErrorCode): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const t = setTimeout(() => reject(new ScreenshotError(code, 'Timed out')), SCREENSHOT_CAPTURE_TIMEOUT_MS);
      promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
    });
  }

  private async _fb_esf(file: File): Promise<string> {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new ScreenshotError('IMAGE_TYPE_UNSUPPORTED', 'PNG/JPG/WebP only.');
    if (file.size > 12 * 1048576) throw new ScreenshotError('IMAGE_TOO_LARGE', 'Max 12 MB.');
    let cleanup = () => {};
    try {
      let source: CanvasImageSource, width: number, height: number;
      if (typeof createImageBitmap === 'function') {
        const bmp = await createImageBitmap(file);
        source = bmp; width = bmp.width; height = bmp.height;
        cleanup = () => bmp.close();
      } else {
        const u = URL.createObjectURL(file);
        cleanup = () => URL.revokeObjectURL(u);
        const img = new Image(); img.src = u; await img.decode();
        source = img; width = img.naturalWidth; height = img.naturalHeight;
      }
      if (width < 1 || height < 1 || width * height > 40_000_000) throw new ScreenshotError('IMAGE_DIMENSIONS_TOO_LARGE', 'Max 40MP.');
      const encoded = this._fb_eis(source, width, height);
      if (!encoded) throw new ScreenshotError('IMAGE_TOO_LARGE', 'Image too large.');
      return encoded;
    } catch (e) {
      if (e instanceof ScreenshotError) throw e;
      throw new ScreenshotError('IMAGE_DECODE_FAILED', e instanceof Error && e.message ? e.message : 'Bad image.', e);
    } finally {
      cleanup();
    }
  }

  private dataUrlToBlob(dataUrl: string): Blob {
    const [header, payload] = dataUrl.split(',', 2);
    if (!header || !payload) throw new ScreenshotError('ENCODE_FAILED', 'Bad image');
    const b = atob(payload), bytes = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i);
    return new Blob([bytes], { type: /^data:([^;]+);base64$/.exec(header)?.[1] || 'image/jpeg' });
  }

  private _fb_rsf(error: unknown): ScreenshotCaptureDiagnostic {
    const d = error instanceof ScreenshotError ? error : new ScreenshotError('CAPTURE_FAILED', error instanceof Error && error.message ? error.message : 'Capture failed.');
    const detail = { code: d.code, message: d.message.slice(0, 240), renderer: 'snapdom' as const };
    this.screenshotDiagnostic = detail;
    console.warn('[feedbacks.dev] capture', detail);
    emit('feedbacks:screenshot-error', detail);
    return detail;
  }

  private _fb_eis(source: CanvasImageSource, sw: number, sh: number): string | null {
    const scale = Math.min(1, 1920 / sw, 1080 / sh);
    const canvas = mk('canvas');
    canvas.width = Math.max(1, Math.round(sw * scale));
    canvas.height = Math.max(1, Math.round(sh * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#faf9f5';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    for (const q of [0.82, 0.68, 0.54, 0.42]) {
      let url: string;
      try { url = canvas.toDataURL('image/jpeg', q); }
      catch (e) { throw new ScreenshotError('CAPTURE_FAILED', (e as Error)?.message || 'Cross-origin', e); }
      if ((url.length - url.indexOf(',') - 1) * 0.75 <= 2.8 * 1048576) return url;
    }
    return null;
  }

  private async _fb_rc(container: HTMLElement, isModal: boolean): Promise<void> {
    if (!this.cfg.requireCaptcha) return;
    const id = isModal ? 'm' : 'i', el = container.querySelector<HTMLElement>(`#fb-captcha-${id}`);
    const isT = this.cfg.captchaProvider === 'turnstile';
    const sitekey = isT ? this.cfg.turnstileSiteKey : this.cfg.hcaptchaSiteKey;
    if (!el || !sitekey) return;
    const hidden = mk('input');
    hidden.type = 'hidden'; hidden.id = `fb-captcha-token-${id}`;
    el.parentElement?.append(hidden);
    const src = isT ? 'https://challenges.cloudflare.com/turnstile/v0/api.js' : 'https://js.hcaptcha.com/1/api.js?render=explicit';
    const api = () => (window as unknown as Record<string, { render?: (e: HTMLElement, o: unknown) => void }>)[isT ? 'turnstile' : 'hcaptcha'];
    try {
      if (!api()?.render) {
        let s = doc.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
        await new Promise<void>((res, rej) => {
          if (!s) { s = mk('script'); s.src = src; s.async = true; doc.head.append(s); }
          on(s, 'load', () => res()); on(s, 'error', () => rej());
          if (api()?.render) res();
        });
      }
      api()?.render?.(el, { sitekey, callback: (tok: string) => { hidden.value = tok; } });
    } catch { /* ignore */ }
  }

  private _fb_ce(field: HTMLElement): void {
    const eid = field.getAttribute('aria-describedby');
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
    if (eid?.startsWith('fb-field-error-')) (field.getRootNode() as Document | ShadowRoot).getElementById(eid)?.remove();
  }

  private _fb_se(container: HTMLElement, message: string, field?: HTMLElement | null, onRetry?: () => void): void {
    container.querySelector('.fb-error')?.remove();
    container.querySelectorAll<HTMLElement>('[aria-invalid="true"]').forEach((item) => this._fb_ce(item));
    const b = container.querySelector('.fb-body');
    if (!b) return;
    const d = mk('div', 'fb-error');
    d.setAttribute('role', 'alert');
    if (field) {
      const eid = `fb-field-error-${field.id || 'field'}`;
      d.id = eid;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', eid);
    }
    d.append(message);
    if (onRetry) {
      const rb = mk('button', 'fb-retry-btn');
      rb.type = 'button'; rb.textContent = 'Retry'; rb.onclick = onRetry;
      d.append(rb);
    }
    b.prepend(d);
    field?.focus();
  }

  private _fb_ss(container: HTMLElement, isModal: boolean): void {
    container.querySelector('.fb-header')?.remove();
    container.querySelector('.fb-powered')?.remove();
    const body = container.querySelector('.fb-body');
    if (body) {
      body.innerHTML = `<div class="fb-success"><div class="fb-success-icon">${CHECK_SVG}</div><h3>${esc(this.cfg.successTitle || 'Thank you!')}</h3><p>${esc(this.cfg.successDescription || 'Your feedback has been sent.')}</p>${isModal ? '<button type="button" class="fb-btn-submit">Close</button>' : ''}</div>`;
      const closeSuccess = body.querySelector('.fb-btn-submit');
      if (closeSuccess) on(closeSuccess, 'click', () => this.close());
    }
    const ov = this._fb_ov;
    if (isModal) setTimeout(() => { if (this._fb_io && this._fb_ov === ov) this.close(); }, 4000);
    else setTimeout(() => {
      if (container.parentElement) {
        container.innerHTML = this._fb_bf(false);
        this._fb_bn(container, false);
        void this._fb_rc(container, false);
      }
    }, 5000);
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
    if (this._fb_mt && (this._fb_mt = false, (activeWidgetInstances = Math.max(0, activeWidgetInstances - 1)) === 0)) {
      doc.getElementById('fb-widget-styles')?.remove();
    }
    this._fb_st = null;
  }

  openUpdates(): Promise<boolean> { return this._fb_upd?.openUpdates() || Promise.resolve(false); }
  closeUpdates(): void { this._fb_upd?.closeUpdates(); }
  getUnreadUpdateCount(): number { return this._fb_upd?.getUnreadUpdateCount() || 0; }
  refreshUpdates(): Promise<void> { return this._fb_upd?.refreshUpdates() || Promise.resolve(); }
}

export default FeedbacksWidget;
