import FeedbacksWidget from './widget';
import { parseScriptWidgetConfig } from './config-cache';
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

    const config = parseScriptWidgetConfig(script);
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
