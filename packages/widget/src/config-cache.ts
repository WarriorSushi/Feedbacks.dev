import type { PublicWidgetConfig, WidgetConfig } from '@feedbacks/shared';

export const FEEDBACKS_CONFIG_UPDATE_EVENT = 'feedbacks:config-update' as const;

const CONFIG_PREFIX = 'feedbacks:widget-config:';
const ENABLED_PREFIX = 'feedbacks:feedback-enabled:';
const DEFAULT_ORIGIN = 'https://app.feedbacks.dev';
const EMBED_MODES = ['modal', 'popover', 'drawer', 'sidebar-tab', 'inline', 'trigger'];
const POSITIONS = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

export function readCachedRemoteWidgetConfig(
  storage: Storage | null | undefined,
  projectKey: string,
): PublicWidgetConfig | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CONFIG_PREFIX + projectKey);
    if (!raw) return null;
    const v: unknown = JSON.parse(raw);
    if (
      !isRecord(v)
      || v.configVersion !== 1
      || typeof v.apiUrl !== 'string'
      || !EMBED_MODES.includes(String(v.embedMode))
    ) {
      return null;
    }
    return v as unknown as PublicWidgetConfig;
  } catch {
    return null;
  }
}

export function writeCachedRemoteWidgetConfig(
  storage: Storage | null | undefined,
  projectKey: string,
  config: PublicWidgetConfig,
): void {
  if (!storage || !isRecord(config)) return;
  try {
    storage.setItem(CONFIG_PREFIX + projectKey, JSON.stringify(config));
  } catch {
    // Storage may be unavailable; ignore.
  }
}

export function readCachedFeedbackEnabled(
  storage: Storage | null | undefined,
  projectKey: string,
): boolean | undefined {
  if (!storage) return undefined;
  try {
    const v: unknown = JSON.parse(storage.getItem(ENABLED_PREFIX + projectKey) || 'null');
    return typeof v === 'boolean' ? v : undefined;
  } catch {
    return undefined;
  }
}

export function writeCachedFeedbackEnabled(
  storage: Storage | null | undefined,
  projectKey: string,
  enabled: boolean,
): void {
  if (!storage) return;
  try {
    storage.setItem(ENABLED_PREFIX + projectKey, JSON.stringify(enabled));
  } catch {
    // Ignore storage errors.
  }
}

export function parseScriptWidgetConfig(script: HTMLScriptElement): WidgetConfig | null {
  const attr = (name: string) => script.getAttribute(`data-${name}`) || undefined;
  const has = (name: string) => script.hasAttribute(`data-${name}`);
  const flag = (name: string) => {
    const v = attr(name);
    return v === 'true' || (has(name) && v !== 'false');
  };
  const num = (name: string) => {
    const v = attr(name);
    if (!v) return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  const projectKey = attr('project');
  if (!projectKey) return null;

  let origin = DEFAULT_ORIGIN;
  try {
    if (script.src) origin = new URL(script.src, window.location.href).origin;
  } catch { /* fallback */ }

  const apiUrl = attr('api-url') || `${origin}/api/feedback`;
  const embedMode = (EMBED_MODES.includes(attr('embed-mode') || '')
    ? attr('embed-mode')
    : 'modal') as WidgetConfig['embedMode'];
  const position = (POSITIONS.includes(attr('position') || '')
    ? attr('position')
    : 'bottom-right') as WidgetConfig['position'];

  const cfg: WidgetConfig = {
    projectKey,
    configVersion: num('config-version') || 1,
    apiUrl,
    updatesApiUrl: attr('updates-api-url') || `${origin}/api/widget/updates`,
    updatesEventsApiUrl: attr('updates-events-api-url') || `${origin}/api/widget/updates/events`,
    embedMode,
    position,
    target: attr('target'),
    buttonText: attr('button-text'),
    primaryColor: attr('color'),
    backgroundColor: attr('bg'),
    scale: num('scale'),
    modalWidth: num('modal-width'),
    enableUpdates: attr('enable-updates') === 'true',
    debug: flag('debug'),
    requireEmail: flag('require-email'),
    requireCaptcha: flag('require-captcha'),
    captchaProvider: attr('captcha-provider') as WidgetConfig['captchaProvider'],
    turnstileSiteKey: attr('turnstile-sitekey'),
    hcaptchaSiteKey: attr('hcaptcha-sitekey'),
    enableType: attr('enable-type') !== 'false',
    enableRating: attr('enable-rating') !== 'false',
    enableScreenshot: flag('enable-screenshot'),
    screenshotRequired: flag('screenshot-required'),
    enableAttachment: flag('enable-attachment'),
    attachmentMaxMB: num('attachment-maxmb'),
    allowedAttachmentMimes: attr('attachment-mimes')?.split(',').map((s) => s.trim()).filter(Boolean),
    formTitle: attr('form-title'),
    formSubtitle: attr('form-subtitle'),
    messageLabel: attr('message-label'),
    messagePlaceholder: attr('message-placeholder'),
    emailLabel: attr('email-label'),
    submitButtonText: attr('submit-text'),
    cancelButtonText: attr('cancel-text'),
    successTitle: attr('success-title'),
    successDescription: attr('success-description'),
    openOnKey: attr('open-key'),
    openAfterMs: num('open-after'),
    templateId: attr('template-id'),
    stylePreset: attr('style-preset') as WidgetConfig['stylePreset'],
    buttonStyle: attr('button-style') as WidgetConfig['buttonStyle'],
    headerArt: attr('header-art') as WidgetConfig['headerArt'],
    headerArtUrl: attr('header-art-url'),
  };

  return cfg;
}
