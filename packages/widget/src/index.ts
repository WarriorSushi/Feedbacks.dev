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
  const queued = Array.isArray(win.FeedbacksQueue) ? (win.FeedbacksQueue as Array<[string, ...unknown[]]>) : [];
  const api = {
    identify: identifyCustomer,
    clearIdentity: clearCustomerIdentity,
    recordBreadcrumb,
    open: (projectKey?: string) => {
      window.dispatchEvent(new CustomEvent('feedbacks:open', { detail: { projectKey } }));
    },
    Widget: FeedbacksWidget,
  };
  win.FeedbacksWidget = FeedbacksWidget;
  win.Feedbacks = api;
  for (const entry of queued) {
    if (entry?.[0] === 'identify' && entry[1]) identifyCustomer(entry[1] as Parameters<typeof identifyCustomer>[0]);
    else if (entry?.[0] === 'clearIdentity') clearCustomerIdentity();
    else if (entry?.[0] === 'recordBreadcrumb' && typeof entry[1] === 'string') recordBreadcrumb(entry[1]);
    else if (entry?.[0] === 'open') api.open(typeof entry[1] === 'string' ? entry[1] : undefined);
  }
  win.FeedbacksQueue = [];
}

export default FeedbacksWidget;
