import type { PublicWidgetConfig, WidgetConfig } from '@feedbacks/shared';

export const FEEDBACKS_CONFIG_UPDATE_EVENT = 'feedbacks:config-update' as const;

const CONFIG_PREFIX = 'feedbacks:widget-config:';
const ENABLED_PREFIX = 'feedbacks:feedback-enabled:';
const EMBED_MODES = ['modal', 'popover', 'drawer', 'sidebar-tab', 'inline', 'trigger'];
const POSITIONS = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];
const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

export function readCachedRemoteWidgetConfig(storage: Storage | null | undefined, projectKey: string): PublicWidgetConfig | null {
  try {
    const v: unknown = JSON.parse(storage?.getItem(CONFIG_PREFIX + projectKey) || 'null');
    return isRecord(v) && v.configVersion === 1 && typeof v.apiUrl === 'string' && EMBED_MODES.includes(String(v.embedMode))
      ? (v as unknown as PublicWidgetConfig)
      : null;
  } catch { return null; }
}

export function writeCachedRemoteWidgetConfig(storage: Storage | null | undefined, projectKey: string, config: PublicWidgetConfig): void {
  if (isRecord(config)) try { storage?.setItem(CONFIG_PREFIX + projectKey, JSON.stringify(config)); } catch { /* ignore */ }
}

export function readCachedFeedbackEnabled(storage: Storage | null | undefined, projectKey: string): boolean | undefined {
  try {
    const v: unknown = JSON.parse(storage?.getItem(ENABLED_PREFIX + projectKey) || 'null');
    return typeof v === 'boolean' ? v : undefined;
  } catch { return undefined; }
}

export function writeCachedFeedbackEnabled(storage: Storage | null | undefined, projectKey: string, enabled: boolean): void {
  try { storage?.setItem(ENABLED_PREFIX + projectKey, JSON.stringify(enabled)); } catch { /* ignore */ }
}

export function parseScriptWidgetConfig(script: HTMLScriptElement): WidgetConfig | null {
  const attr = (n: string) => script.getAttribute(`data-${n}`) || undefined;
  const num = (n: string) => { const v = attr(n), x = v ? Number(v) : NaN; return Number.isFinite(x) ? x : undefined; };
  const projectKey = attr('project');
  if (!projectKey) return null;

  let origin = 'https://app.feedbacks.dev';
  try { if (script.src) origin = new URL(script.src, location.href).origin; } catch { /* fallback */ }

  const cfg: Record<string, unknown> = {
    projectKey,
    configVersion: num('config-version') || 1,
    apiUrl: attr('api-url') || `${origin}/api/feedback`,
    updatesApiUrl: attr('updates-api-url') || `${origin}/api/widget/updates`,
    updatesEventsApiUrl: attr('updates-events-api-url') || `${origin}/api/widget/updates/events`,
    embedMode: EMBED_MODES.includes(attr('embed-mode') || '') ? attr('embed-mode') : 'modal',
    position: POSITIONS.includes(attr('position') || '') ? attr('position') : 'bottom-right',
    enableUpdates: attr('enable-updates') === 'true',
    enableType: attr('enable-type') !== 'false',
    enableRating: attr('enable-rating') !== 'false',
    allowedAttachmentMimes: attr('attachment-mimes')?.split(',').map((s) => s.trim()).filter(Boolean),
    primaryColor: attr('color'),
    backgroundColor: attr('bg'),
    turnstileSiteKey: attr('turnstile-sitekey'),
    hcaptchaSiteKey: attr('hcaptcha-sitekey'),
    submitButtonText: attr('submit-text'),
    cancelButtonText: attr('cancel-text'),
    openOnKey: attr('open-key'),
    scale: num('scale'),
    modalWidth: num('modal-width'),
    borderRadiusPx: num('border-radius-px'),
    attachmentMaxMB: num('attachment-maxmb'),
    openAfterMs: num('open-after'),
  };

  for (const k of 'target buttonText captchaProvider formTitle formSubtitle messageLabel messagePlaceholder emailLabel successTitle successDescription templateId stylePreset fontStyle density buttonStyle buttonIcon headerArt headerArtUrl'.split(' ')) {
    cfg[k] = attr(kebab(k));
  }
  for (const k of 'debug requireEmail requireCaptcha enableScreenshot screenshotRequired enableAttachment'.split(' ')) {
    const n = kebab(k), v = attr(n);
    cfg[k] = v === 'true' || (script.hasAttribute(`data-${n}`) && v !== 'false');
  }

  return cfg as unknown as WidgetConfig;
}
