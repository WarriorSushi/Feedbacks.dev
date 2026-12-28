export type WidgetStylePreset = 'sharp' | 'rounded' | 'minimal' | 'dark'

export type WidgetHeaderArt =
  | 'none'
  | 'mascot'
  | 'terminal'
  | 'bug-radar'
  | 'spark'
  | 'roadmap'
  | 'custom'

export type WidgetCustomFieldType = 'text' | 'select' | 'checkbox'

export interface WidgetCustomField {
  id: string
  label: string
  type: WidgetCustomFieldType
  placeholder?: string
  options?: string[]
  required?: boolean
}

export interface FormTemplateDefinition {
  id: string
  name: string
  tagline: string
  bestFor: string
  badge: string
  config: {
    templateId: string
    stylePreset: WidgetStylePreset
    headerArt: WidgetHeaderArt
    primaryColor: string
    buttonText: string
    formTitle: string
    formSubtitle: string
    messageLabel: string
    messagePlaceholder: string
    submitButtonText: string
    successTitle: string
    successDescription: string
    enableType: boolean
    enableRating: boolean
    enableScreenshot: boolean
    requireEmail: boolean
    customFields?: WidgetCustomField[]
  }
}

export const WIDGET_STYLE_PRESETS: ReadonlyArray<{
  id: WidgetStylePreset
  label: string
  description: string
}> = [
  { id: 'sharp', label: 'TypeSafe Sharp', description: 'Crisp 0px architectural corners and strong ink framing.' },
  { id: 'rounded', label: 'Classic Rounded', description: 'Balanced modern SaaS card with soft corners.' },
  { id: 'minimal', label: 'Soft Minimal', description: 'Airy flat form that blends into clean editorial layouts.' },
  { id: 'dark', label: 'High-Contrast Dark', description: 'Deep #1E1E1E surface with warm alabaster text.' },
]

export const WIDGET_HEADER_ART_OPTIONS: ReadonlyArray<{
  id: WidgetHeaderArt
  label: string
  description: string
}> = [
  { id: 'mascot', label: 'Living Logo', description: 'Black & Flamingo Pink pixel badge.' },
  { id: 'terminal', label: 'CLI Terminal', description: 'Developer prompt icon for technical apps.' },
  { id: 'bug-radar', label: 'Bug Radar', description: 'Telemetry pulse badge for bug reports.' },
  { id: 'spark', label: 'Idea Spark', description: 'Feature & roadmap highlight icon.' },
  { id: 'roadmap', label: 'Roadmap Pulse', description: 'Changelog & voting board emblem.' },
  { id: 'custom', label: 'Custom Image URL', description: 'Your own HTTPS brand artwork or icon.' },
  { id: 'none', label: 'None', description: 'Text-only compact header.' },
]

export const FORM_TEMPLATES: readonly FormTemplateDefinition[] = [
  {
    id: 'bug-flight-recorder',
    name: 'Bug Report + Flight-Recorder',
    tagline: 'Captures console errors, failed API calls, and screenshots automatically.',
    bestFor: 'SaaS & developer apps',
    badge: 'Recommended',
    config: {
      templateId: 'bug-flight-recorder',
      stylePreset: 'sharp',
      headerArt: 'bug-radar',
      primaryColor: '#F386A1',
      buttonText: 'Report a bug',
      formTitle: 'Spot a bug?',
      formSubtitle: 'We automatically attach recent errors so you do not have to explain everything.',
      messageLabel: 'What happened?',
      messagePlaceholder: 'Tell us what you clicked and what you expected to happen...',
      submitButtonText: 'Send bug report',
      successTitle: 'Bug captured',
      successDescription: 'Thanks. Diagnostics were attached so our team can reproduce this fast.',
      enableType: true,
      enableRating: false,
      enableScreenshot: true,
      requireEmail: false,
      customFields: [
        {
          id: 'severity',
          label: 'How much is this blocking you?',
          type: 'select',
          options: ['Minor annoyance', 'Slows me down', 'Blocking my work'],
        },
      ],
    },
  },
  {
    id: 'feature-request',
    name: 'Feature Request + Deflection',
    tagline: 'Collects ideas while surfacing existing requests to upvote first.',
    bestFor: 'Public roadmaps & PLG',
    badge: 'Roadmap',
    config: {
      templateId: 'feature-request',
      stylePreset: 'sharp',
      headerArt: 'spark',
      primaryColor: '#346BCB',
      buttonText: 'Request feature',
      formTitle: 'What should we build next?',
      formSubtitle: 'Existing requests pop up as you type so you can +1 them in one click.',
      messageLabel: 'Describe your idea',
      messagePlaceholder: 'What problem are you trying to solve, and how would this help?',
      submitButtonText: 'Submit idea',
      successTitle: 'Idea logged',
      successDescription: 'We rank requests by user demand and customer impact.',
      enableType: true,
      enableRating: false,
      enableScreenshot: false,
      requireEmail: false,
      customFields: [
        {
          id: 'area',
          label: 'Product area',
          type: 'select',
          options: ['Core workflow', 'Integrations', 'Mobile app', 'Billing / Admin'],
        },
      ],
    },
  },
  {
    id: 'nps-pulse',
    name: 'Quick NPS / Emoji Pulse',
    tagline: 'Ultra-short 1-5 rating plus optional one-line reason.',
    bestFor: 'Post-action check-ins',
    badge: 'Fastest',
    config: {
      templateId: 'nps-pulse',
      stylePreset: 'minimal',
      headerArt: 'mascot',
      primaryColor: '#03AA5C',
      buttonText: 'Rate experience',
      formTitle: 'How is it going so far?',
      formSubtitle: 'Takes 10 seconds and goes straight to the founder.',
      messageLabel: 'What is one thing we could make better?',
      messagePlaceholder: 'Short and honest is best...',
      submitButtonText: 'Send pulse',
      successTitle: 'Appreciate it!',
      successDescription: 'Your rating helps us prioritize what to improve this week.',
      enableType: false,
      enableRating: true,
      enableScreenshot: false,
      requireEmail: false,
    },
  },
  {
    id: 'onboarding-friction',
    name: 'Onboarding Friction Check',
    tagline: 'Catches setup drop-off before new users churn silently.',
    bestFor: 'First-run & setup pages',
    badge: 'Activation',
    config: {
      templateId: 'onboarding-friction',
      stylePreset: 'sharp',
      headerArt: 'terminal',
      primaryColor: '#8B6ECD',
      buttonText: 'Stuck? Tell us',
      formTitle: 'Anything confusing during setup?',
      formSubtitle: 'Tell us where you slowed down and we will fix the flow.',
      messageLabel: 'Where did you get stuck?',
      messagePlaceholder: 'Missing docs, unclear step, or an error message...',
      submitButtonText: 'Send note',
      successTitle: 'Thank you for flagging this',
      successDescription: 'We review every onboarding report daily.',
      enableType: false,
      enableRating: true,
      enableScreenshot: true,
      requireEmail: false,
      customFields: [
        {
          id: 'step',
          label: 'Setup step',
          type: 'select',
          options: ['Account / Auth', 'Install snippet', 'First test', 'Integrations'],
        },
      ],
    },
  },
  {
    id: 'support-triage',
    name: 'Support Triage',
    tagline: 'Structured help request with required email and screenshot support.',
    bestFor: 'Customer support & help',
    badge: 'Support',
    config: {
      templateId: 'support-triage',
      stylePreset: 'rounded',
      headerArt: 'mascot',
      primaryColor: '#346BCB',
      buttonText: 'Need help?',
      formTitle: 'Contact support',
      formSubtitle: 'Share the details below and we will follow up by email.',
      messageLabel: 'How can we help?',
      messagePlaceholder: 'Describe what you need help with...',
      submitButtonText: 'Send request',
      successTitle: 'Support request received',
      successDescription: 'We have your email and technical context and will reply soon.',
      enableType: true,
      enableRating: false,
      enableScreenshot: true,
      requireEmail: true,
      customFields: [
        {
          id: 'urgency',
          label: 'Urgency',
          type: 'select',
          options: ['General question', 'Need help today', 'Production issue'],
        },
      ],
    },
  },
  {
    id: 'beta-tester',
    name: 'Beta Tester Capture',
    tagline: 'High-signal feedback form built for early access cohorts.',
    bestFor: 'Beta launches & TestFlight',
    badge: 'Beta',
    config: {
      templateId: 'beta-tester',
      stylePreset: 'dark',
      headerArt: 'terminal',
      primaryColor: '#F386A1',
      buttonText: 'Beta feedback',
      formTitle: 'Early access feedback',
      formSubtitle: 'You are testing a new build. Tell us what felt rough or awesome.',
      messageLabel: 'Notes from this session',
      messagePlaceholder: 'What broke, felt slow, or surprised you?',
      submitButtonText: 'Submit beta note',
      successTitle: 'Logged for the next build',
      successDescription: 'Thanks for helping shape this release.',
      enableType: true,
      enableRating: true,
      enableScreenshot: true,
      requireEmail: false,
      customFields: [
        {
          id: 'feature',
          label: 'Feature tested',
          type: 'text',
          placeholder: 'e.g. Checkout, Dark mode, MCP',
        },
      ],
    },
  },
  {
    id: 'changelog-reaction',
    name: 'Changelog Reaction',
    tagline: 'Measures immediate reaction right after shipping a feature.',
    bestFor: 'What’s New & launch pages',
    badge: 'Launch',
    config: {
      templateId: 'changelog-reaction',
      stylePreset: 'sharp',
      headerArt: 'roadmap',
      primaryColor: '#09AEA1',
      buttonText: 'Share reaction',
      formTitle: 'What do you think of this release?',
      formSubtitle: 'Tell us if this solved your workflow or missed a detail.',
      messageLabel: 'Your reaction',
      messagePlaceholder: 'Love it, or wish it also did...',
      submitButtonText: 'Send reaction',
      successTitle: 'Thanks for the signal!',
      successDescription: 'Your feedback guides the follow-up polish.',
      enableType: false,
      enableRating: true,
      enableScreenshot: false,
      requireEmail: false,
    },
  },
] as const

export function getFormTemplate(templateId?: string | null): FormTemplateDefinition | undefined {
  if (!templateId) return undefined
  return FORM_TEMPLATES.find((template) => template.id === templateId)
}
