import FeedbacksWidget from './widget';
import { parseScriptWidgetConfig } from './config-cache';
import { clearCustomerIdentity, identifyCustomer, recordBreadcrumb } from './flight-recorder';

export type { WidgetConfig, FeedbackData, FeedbackResponse, CategoryType, EmbedMode, Position } from './types';
export { FeedbacksWidget, identifyCustomer, clearCustomerIdentity, recordBreadcrumb };

const autoInit = () => {
  document.querySelectorAll<HTMLScriptElement>('script[data-project]').forEach((s) => {
    if (s.dataset.fbInitialized) return;
    s.dataset.fbInitialized = 'true';
    const cfg = parseScriptWidgetConfig(s);
    if (cfg) new FeedbacksWidget(cfg, { manualPresentation: s.hasAttribute('data-feedbacks-manual-trigger') });
  });
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoInit);
else autoInit();

if (typeof window !== 'undefined') {
  const win = window as unknown as Record<string, unknown>;
  const q = Array.isArray(win.FeedbacksQueue) ? (win.FeedbacksQueue as Array<[string, unknown?]>) : [];
  const open = (projectKey?: string) => dispatchEvent(new CustomEvent('feedbacks:open', { detail: { projectKey } }));
  win.FeedbacksWidget = FeedbacksWidget;
  win.Feedbacks = { identify: identifyCustomer, clearIdentity: clearCustomerIdentity, recordBreadcrumb, open, Widget: FeedbacksWidget };
  for (const e of q) {
    if (e?.[0] === 'identify' && e[1]) identifyCustomer(e[1] as Parameters<typeof identifyCustomer>[0]);
    else if (e?.[0] === 'clearIdentity') clearCustomerIdentity();
    else if (e?.[0] === 'recordBreadcrumb' && typeof e[1] === 'string') recordBreadcrumb(e[1]);
    else if (e?.[0] === 'open') open(typeof e[1] === 'string' ? e[1] : undefined);
  }
  win.FeedbacksQueue = [];
}

export default FeedbacksWidget;
