import { buildFeedbackApiUrl, parseWidgetDataAttributes } from '@feedbacks/shared';
import FeedbacksWidget from './widget';
import {
  clearCustomerIdentity,
  identifyCustomer,
  recordBreadcrumb,
} from './flight-recorder';

export type { WidgetConfig, FeedbackData, FeedbackResponse, CategoryType, EmbedMode, Position } from './types';
export { FeedbacksWidget, identifyCustomer, clearCustomerIdentity, recordBreadcrumb };

// Auto-init from script data attributes
function autoInit(): void {
  const scripts = document.querySelectorAll<HTMLScriptElement>('script[data-project]');

  scripts.forEach((script) => {
    if (script.hasAttribute('data-fb-initialized')) return;
    script.setAttribute('data-fb-initialized', 'true');

    const attr = (name: string) => script.getAttribute(`data-${name}`) || undefined;
    let derivedApiUrl: string | undefined;
    if (!attr('api-url')) {
      try {
        derivedApiUrl = buildFeedbackApiUrl(new URL(script.src, window.location.href).origin);
      } catch {
        derivedApiUrl = undefined;
      }
    }
    const kebabOverrides: Record<string, string> = {
      turnstileSiteKey: 'turnstile-sitekey',
      hcaptchaSiteKey: 'hcaptcha-sitekey',
      attachmentMaxMB: 'attachment-maxmb',
    };
    const keys = 'project configVersion embedMode target position buttonText color bg scale modalWidth enableUpdates updatesApiUrl updatesEventsApiUrl debug requireEmail requireCaptcha captchaProvider turnstileSiteKey hcaptchaSiteKey enableType enableRating enableScreenshot screenshotRequired enableAttachment attachmentMaxMB attachmentMimes formTitle formSubtitle messageLabel messagePlaceholder emailLabel submitText cancelText successTitle successDescription openKey openAfter'.split(' ');
    const attrs: Record<string, string | undefined> = { apiUrl: attr('api-url') || derivedApiUrl };
    for (const k of keys) attrs[k] = attr(kebabOverrides[k] || k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`));
    const has = (a: string) => script.hasAttribute(`data-${a}`);
    const config = parseWidgetDataAttributes(attrs, {
      debug: has('debug'),
      requireEmail: has('require-email'),
      requireCaptcha: has('require-captcha'),
      enableScreenshot: has('enable-screenshot'),
      screenshotRequired: has('screenshot-required'),
      enableAttachment: has('enable-attachment'),
    });
    if (!config) return;

    new FeedbacksWidget(config, {
      manualPresentation: script.hasAttribute('data-feedbacks-manual-trigger'),
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoInit);
} else {
  autoInit();
}

// Make available globally for programmatic use (SDK + legacy global)
if (typeof window !== 'undefined') {
  const win = window as unknown as Record<string, unknown>;
  win.FeedbacksWidget = FeedbacksWidget;
  win.Feedbacks = {
    identify: identifyCustomer,
    clearIdentity: clearCustomerIdentity,
    recordBreadcrumb,
    open: (projectKey?: string) => {
      window.dispatchEvent(new CustomEvent('feedbacks:open', { detail: { projectKey } }));
    },
    Widget: FeedbacksWidget,
  };
}

export default FeedbacksWidget;
