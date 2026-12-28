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
    const keys: Array<[string, string]> = [
      ['project', 'project'], ['configVersion', 'config-version'], ['embedMode', 'embed-mode'],
      ['target', 'target'], ['position', 'position'], ['buttonText', 'button-text'],
      ['color', 'color'], ['bg', 'bg'], ['scale', 'scale'], ['modalWidth', 'modal-width'],
      ['enableUpdates', 'enable-updates'], ['updatesApiUrl', 'updates-api-url'],
      ['updatesEventsApiUrl', 'updates-events-api-url'], ['debug', 'debug'],
      ['requireEmail', 'require-email'], ['requireCaptcha', 'require-captcha'],
      ['captchaProvider', 'captcha-provider'], ['turnstileSiteKey', 'turnstile-sitekey'],
      ['hcaptchaSiteKey', 'hcaptcha-sitekey'], ['enableType', 'enable-type'],
      ['enableRating', 'enable-rating'], ['enableScreenshot', 'enable-screenshot'],
      ['screenshotRequired', 'screenshot-required'], ['enableAttachment', 'enable-attachment'],
      ['attachmentMaxMB', 'attachment-maxmb'], ['attachmentMimes', 'attachment-mimes'],
      ['formTitle', 'form-title'], ['formSubtitle', 'form-subtitle'],
      ['messageLabel', 'message-label'], ['messagePlaceholder', 'message-placeholder'],
      ['emailLabel', 'email-label'], ['submitText', 'submit-text'], ['cancelText', 'cancel-text'],
      ['successTitle', 'success-title'], ['successDescription', 'success-description'],
      ['openKey', 'open-key'], ['openAfter', 'open-after'],
    ];
    const attrs: Record<string, string | undefined> = { apiUrl: attr('api-url') || derivedApiUrl };
    for (const [k, a] of keys) attrs[k] = attr(a);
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
