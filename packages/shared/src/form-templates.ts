export type WidgetStylePreset =
  | 'rounded'
  | 'ultra-minimal'
  | 'sharp'
  | 'minimal'
  | 'dark'
  | 'terminal'
  | 'glass'
  | 'editorial'

export type WidgetFontStyle = 'inherit' | 'sans' | 'mono' | 'serif'
export type WidgetDensity = 'compact' | 'default' | 'spacious'

export type WidgetButtonStyle =
  | 'pill'
  | 'rounded'
  | 'sharp'
  | 'outline'
  | 'soft'
  | 'edge-tab'
  | 'icon'

export type WidgetButtonIcon =
  | 'none'
  | 'chat'
  | 'bug'
  | 'spark'
  | 'megaphone'
  | 'heart'
  | 'help'
  | 'bolt'
  | 'lightbulb'

export type WidgetHeaderArt =
  | 'none'
  | 'terminal'
  | 'bug-radar'
  | 'spark'
  | 'roadmap'
  | 'megaphone'
  | 'shield'
  | 'rocket'
  | 'heart'
  | 'bolt'
  | 'layers'
  | 'compass'
  | 'custom'

export type WidgetCustomFieldType = 'text' | 'select' | 'checkbox'

export type FormTemplateCategory =
  | 'Bugs & QA'
  | 'Product & Growth'
  | 'Customer & Support'
  | 'Mobile & Docs'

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
  category: FormTemplateCategory
  tagline: string
  bestFor: string
  badge: string
  config: {
    templateId: string
    stylePreset: WidgetStylePreset
    buttonStyle: WidgetButtonStyle
    buttonIcon?: WidgetButtonIcon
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
  badge?: string
}> = [
  { id: 'rounded', label: 'Classic Rounded', description: 'Balanced modern SaaS card with soft corners.', badge: 'Default' },
  { id: 'minimal', label: 'Soft Minimal', description: 'Airy flat form that blends into clean editorial layouts.' },
  { id: 'ultra-minimal', label: 'Ultra Minimal', description: 'Hairline whisper-quiet card with zero clutter and focused copy.', badge: 'Clean' },
  { id: 'glass', label: 'Frosted Glass', description: 'Translucent backdrop-blur surface floating above your app.', badge: 'New' },
  { id: 'dark', label: 'High-Contrast Dark', description: 'Deep graphite-slate surface with warm alabaster text.' },
  { id: 'editorial', label: 'Warm Editorial', description: 'Warm ivory paper and whisper ink borders inspired by feedbacks.dev.', badge: 'Signature' },
  { id: 'terminal', label: 'Terminal Mono', description: 'Monospace developer CLI aesthetic with technical precision.', badge: 'Dev' },
  { id: 'sharp', label: 'TypeSafe Sharp', description: 'Crisp 0px architectural corners and strong ink framing.' },
]

export const WIDGET_FONT_STYLES: ReadonlyArray<{
  id: WidgetFontStyle
  label: string
  description: string
}> = [
  { id: 'inherit', label: 'Match host app', description: 'Inherits your site typography automatically.' },
  { id: 'sans', label: 'Clean UI Sans', description: 'Crisp system geometric sans-serif.' },
  { id: 'mono', label: 'Developer Mono', description: 'Technical monospace font across inputs and labels.' },
  { id: 'serif', label: 'Editorial Serif', description: 'Warm book-grade serif for publishing and content apps.' },
]

export const WIDGET_DENSITY_OPTIONS: ReadonlyArray<{
  id: WidgetDensity
  label: string
  description: string
}> = [
  { id: 'compact', label: 'Compact', description: 'Tight padding and condensed spacing to save screen space.' },
  { id: 'default', label: 'Balanced', description: 'Standard comfortable spacing for web and mobile.' },
  { id: 'spacious', label: 'Spacious', description: 'Generous breathing room for focused feedback modals.' },
]

export const WIDGET_BUTTON_STYLES: ReadonlyArray<{
  id: WidgetButtonStyle
  label: string
  description: string
}> = [
  { id: 'pill', label: 'Floating Pill', description: 'Classic rounded pill with icon and text.' },
  { id: 'rounded', label: 'Modern Rounded', description: 'Soft 10px radius button for modern SaaS apps.' },
  { id: 'outline', label: 'Crisp Outline', description: 'Clean light button with colored border and label.' },
  { id: 'soft', label: 'Soft Tinted', description: 'Subtle tinted surface with high-legibility accent text.' },
  { id: 'edge-tab', label: 'Docked Edge Tab', description: 'Vertical feedback tab docked cleanly to the screen edge.' },
  { id: 'icon', label: 'Compact Icon', description: 'Minimal floating circular icon button with tooltip.' },
  { id: 'sharp', label: 'Architectural Sharp', description: '0px corners with bold ink frame and offset shadow.' },
]

export const WIDGET_BUTTON_ICON_OPTIONS: ReadonlyArray<{
  id: WidgetButtonIcon
  label: string
  description: string
}> = [
  { id: 'none', label: 'No icon (Text only)', description: 'Clean text-only launcher button with no icon.' },
  { id: 'chat', label: 'Chat Bubble', description: 'Classic feedback conversation icon.' },
  { id: 'bug', label: 'Bug Report', description: 'Ideal for QA and issue reporting.' },
  { id: 'spark', label: 'Idea Spark', description: 'Best for feature requests and ideas.' },
  { id: 'megaphone', label: 'Megaphone', description: 'Loud callout for announcements & notes.' },
  { id: 'heart', label: 'Heart', description: 'Friendly tone for praise and pulse checks.' },
  { id: 'help', label: 'Question Mark', description: 'Helpful for support and docs pages.' },
  { id: 'bolt', label: 'Lightning Bolt', description: 'Quick-action energy icon.' },
  { id: 'lightbulb', label: 'Lightbulb', description: 'Great for suggestions & roadmaps.' },
]

export const WIDGET_HEADER_ART_OPTIONS: ReadonlyArray<{
  id: WidgetHeaderArt
  label: string
  description: string
}> = [
  { id: 'none', label: 'None (Clean Text)', description: 'Text-only compact header with zero clutter.' },
  { id: 'terminal', label: 'CLI Terminal', description: 'Developer prompt icon for technical apps.' },
  { id: 'bug-radar', label: 'Bug Radar', description: 'Telemetry target icon for bug reports.' },
  { id: 'spark', label: 'Idea Spark', description: 'Feature & roadmap highlight icon.' },
  { id: 'roadmap', label: 'Roadmap Pulse', description: 'Changelog & voting board emblem.' },
  { id: 'megaphone', label: 'Megaphone', description: 'Announcements & product updates emblem.' },
  { id: 'shield', label: 'Shield', description: 'Security, trust, and verified support badge.' },
  { id: 'rocket', label: 'Rocket', description: 'Launch, beta, and release feedback mark.' },
  { id: 'heart', label: 'Heart', description: 'Warm customer appreciation mark.' },
  { id: 'bolt', label: 'Bolt', description: 'Fast pulse and quick-report icon.' },
  { id: 'layers', label: 'Layers', description: 'Full-stack product & workflow emblem.' },
  { id: 'compass', label: 'Compass', description: 'Guidance, onboarding, and docs badge.' },
  { id: 'custom', label: 'Custom Image URL', description: 'Your own HTTPS brand logo or icon.' },
]

export const DEFAULT_FORM_TEMPLATE: FormTemplateDefinition = {
  id: 'default',
  name: 'Default (Clean)',
  category: 'Product & Growth',
  tagline: 'Balanced feedbacks.dev default with category picker, star rating, and optional email.',
  bestFor: 'Every app & website',
  badge: 'Default',
  config: {
    templateId: 'default',
    stylePreset: 'rounded',
    buttonStyle: 'pill',
    buttonIcon: 'chat',
    headerArt: 'rocket',
    primaryColor: '#346BCB',
    buttonText: 'Feedback',
    formTitle: 'Send Feedback',
    formSubtitle: 'Help us improve by sharing your thoughts',
    messageLabel: 'Your feedback',
    messagePlaceholder: "What's on your mind?",
    submitButtonText: 'Send Feedback',
    successTitle: 'Thank you!',
    successDescription: 'Your feedback has been sent successfully.',
    enableType: true,
    enableRating: true,
    enableScreenshot: false,
    requireEmail: false,
  },
}

export const FORM_TEMPLATE_CATEGORIES: readonly FormTemplateCategory[] = [
  'Bugs & QA',
  'Product & Growth',
  'Customer & Support',
  'Mobile & Docs',
] as const

export const FORM_TEMPLATES: readonly FormTemplateDefinition[] = [
  {
    id: 'bug-flight-recorder',
    name: 'Bug Report + Flight-Recorder',
    category: 'Bugs & QA',
    tagline: 'Captures console errors, failed API calls, and screenshots automatically.',
    bestFor: 'SaaS & developer apps',
    badge: 'Recommended',
    config: {
      templateId: 'bug-flight-recorder',
      stylePreset: 'rounded',
      buttonStyle: 'pill',
      buttonIcon: 'chat',
      headerArt: 'rocket',
      primaryColor: '#346BCB',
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
    category: 'Product & Growth',
    tagline: 'Collects ideas while surfacing existing requests to upvote first.',
    bestFor: 'Public roadmaps & PLG',
    badge: 'Roadmap',
    config: {
      templateId: 'feature-request',
      stylePreset: 'rounded',
      buttonStyle: 'pill',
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
    id: 'general-feedback',
    name: 'Clean General Feedback',
    category: 'Product & Growth',
    tagline: 'Minimal, distraction-free single-box form that blends into any app.',
    bestFor: 'Every web app & dashboard',
    badge: 'Cleanest',
    config: {
      templateId: 'general-feedback',
      stylePreset: 'minimal',
      buttonStyle: 'soft',
      headerArt: 'none',
      primaryColor: '#18181B',
      buttonText: 'Feedback',
      formTitle: 'Share feedback',
      formSubtitle: 'Ideas, rough edges, or quick thoughts go straight to the team.',
      messageLabel: 'Your message',
      messagePlaceholder: 'What is working well or feeling rough right now?',
      submitButtonText: 'Send feedback',
      successTitle: 'Thanks for sharing',
      successDescription: 'We read every note and use it to guide our next sprint.',
      enableType: true,
      enableRating: false,
      enableScreenshot: false,
      requireEmail: false,
    },
  },
  {
    id: 'nps-pulse',
    name: 'Quick NPS / CSAT Pulse',
    category: 'Product & Growth',
    tagline: 'Ultra-short 1-5 rating plus an optional one-line reason.',
    bestFor: 'Post-action check-ins',
    badge: 'Fastest',
    config: {
      templateId: 'nps-pulse',
      stylePreset: 'minimal',
      buttonStyle: 'pill',
      headerArt: 'none',
      primaryColor: '#03AA5C',
      buttonText: 'Rate experience',
      formTitle: 'How is it going so far?',
      formSubtitle: 'Takes 10 seconds and goes straight to the product team.',
      messageLabel: 'What is one thing we could make better?',
      messagePlaceholder: 'Short and honest is best...',
      submitButtonText: 'Send rating',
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
    category: 'Product & Growth',
    tagline: 'Catches setup drop-off before new users churn silently.',
    bestFor: 'First-run & setup pages',
    badge: 'Activation',
    config: {
      templateId: 'onboarding-friction',
      stylePreset: 'rounded',
      buttonStyle: 'outline',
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
    name: 'Support & Help Desk',
    category: 'Customer & Support',
    tagline: 'Structured help request with required email, urgency, and screenshot capture.',
    bestFor: 'Customer support & help',
    badge: 'Support',
    config: {
      templateId: 'support-triage',
      stylePreset: 'rounded',
      buttonStyle: 'rounded',
      headerArt: 'none',
      primaryColor: '#2563EB',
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
    id: 'docs-helpful',
    name: 'Docs & Guide Feedback',
    category: 'Mobile & Docs',
    tagline: 'Docked edge tab built for API docs, help centers, and developer portals.',
    bestFor: 'Documentation sites',
    badge: 'Docs',
    config: {
      templateId: 'docs-helpful',
      stylePreset: 'minimal',
      buttonStyle: 'edge-tab',
      headerArt: 'terminal',
      primaryColor: '#0F766E',
      buttonText: 'Docs feedback',
      formTitle: 'Was this page helpful?',
      formSubtitle: 'Flag outdated snippets, broken links, or missing examples on this page.',
      messageLabel: 'What was missing or unclear?',
      messagePlaceholder: 'e.g. Example failed on Next.js 15, missing auth header...',
      submitButtonText: 'Improve this page',
      successTitle: 'Docs note saved',
      successDescription: 'We automatically captured the current page URL for our docs team.',
      enableType: false,
      enableRating: true,
      enableScreenshot: false,
      requireEmail: false,
      customFields: [
        {
          id: 'docs_issue',
          label: 'Issue type',
          type: 'select',
          options: ['Missing example', 'Outdated step', 'Typo / broken link', 'Worked great'],
        },
      ],
    },
  },
  {
    id: 'churn-exit',
    name: 'Cancellation / Exit Survey',
    category: 'Customer & Support',
    tagline: 'Captures honest churn reasons and win-back conditions in one screen.',
    bestFor: 'Billing & downgrade flows',
    badge: 'Retention',
    config: {
      templateId: 'churn-exit',
      stylePreset: 'rounded',
      buttonStyle: 'outline',
      headerArt: 'none',
      primaryColor: '#DC2626',
      buttonText: 'Share reason',
      formTitle: 'Before you go, what missed the mark?',
      formSubtitle: 'Your honest answer goes straight to the founders so we can fix what matters.',
      messageLabel: 'What made you decide to pause or leave?',
      messagePlaceholder: 'Missing integration, pricing, switched tools, or project wrapped up...',
      submitButtonText: 'Submit response',
      successTitle: 'Thank you for your honesty',
      successDescription: 'We appreciate the time you spent with us and will act on your note.',
      enableType: false,
      enableRating: true,
      enableScreenshot: false,
      requireEmail: false,
      customFields: [
        {
          id: 'reason',
          label: 'Primary reason',
          type: 'select',
          options: ['Missing feature', 'Too expensive', 'Found another tool', 'Hard to set up', 'No longer needed'],
          required: true,
        },
        {
          id: 'winback',
          label: 'Notify me if you ship what I needed',
          type: 'checkbox',
        },
      ],
    },
  },
  {
    id: 'beta-tester',
    name: 'Beta & Early Access Notes',
    category: 'Bugs & QA',
    tagline: 'High-contrast dark capture form tuned for early access and preview builds.',
    bestFor: 'Beta launches & TestFlight',
    badge: 'Beta',
    config: {
      templateId: 'beta-tester',
      stylePreset: 'dark',
      buttonStyle: 'rounded',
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
    id: 'mobile-crash',
    name: 'Mobile App Crash & UX Report',
    category: 'Mobile & Docs',
    tagline: 'Built for iOS, Android, React Native, and Flutter sheets with compact icon trigger.',
    bestFor: 'iOS, Android & Expo apps',
    badge: 'Mobile',
    config: {
      templateId: 'mobile-crash',
      stylePreset: 'dark',
      buttonStyle: 'icon',
      headerArt: 'bug-radar',
      primaryColor: '#EA580C',
      buttonText: 'Report issue',
      formTitle: 'Report an app issue',
      formSubtitle: 'Device model, OS, and app build are captured automatically.',
      messageLabel: 'What went wrong?',
      messagePlaceholder: 'Describe what you tapped right before the glitch or freeze...',
      submitButtonText: 'Send report',
      successTitle: 'Report received',
      successDescription: 'Our mobile team received your device and build diagnostics.',
      enableType: true,
      enableRating: false,
      enableScreenshot: true,
      requireEmail: false,
      customFields: [
        {
          id: 'screen',
          label: 'Screen or flow',
          type: 'text',
          placeholder: 'e.g. Login, Camera upload, Checkout',
        },
        {
          id: 'frequency',
          label: 'How often does this happen?',
          type: 'select',
          options: ['Every time', 'Sometimes', 'Just happened once'],
        },
      ],
    },
  },
  {
    id: 'changelog-reaction',
    name: 'Release / What’s New Reaction',
    category: 'Product & Growth',
    tagline: 'Measures immediate reaction right after shipping a feature or redesign.',
    bestFor: 'Changelog & launch pages',
    badge: 'Launch',
    config: {
      templateId: 'changelog-reaction',
      stylePreset: 'rounded',
      buttonStyle: 'soft',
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
  {
    id: 'enterprise-inquiry',
    name: 'Pricing & Team Inquiry',
    category: 'Customer & Support',
    tagline: 'Captures warm team upgrades, custom limits, and security review requests.',
    bestFor: 'Pricing & enterprise pages',
    badge: 'Sales',
    config: {
      templateId: 'enterprise-inquiry',
      stylePreset: 'rounded',
      buttonStyle: 'rounded',
      headerArt: 'spark',
      primaryColor: '#4F46E5',
      buttonText: 'Talk to us',
      formTitle: 'Questions about plans or teams?',
      formSubtitle: 'Tell us about your team and we will follow up with the right setup.',
      messageLabel: 'What are you looking to solve?',
      messagePlaceholder: 'Custom limits, SSO/security review, annual billing, or onboarding...',
      submitButtonText: 'Request follow-up',
      successTitle: 'Inquiry received',
      successDescription: 'We will get back to your work email shortly.',
      enableType: false,
      enableRating: false,
      enableScreenshot: false,
      requireEmail: true,
      customFields: [
        {
          id: 'company',
          label: 'Company name',
          type: 'text',
          placeholder: 'e.g. Acme Inc.',
          required: true,
        },
        {
          id: 'team_size',
          label: 'Team size',
          type: 'select',
          options: ['1-10', '11-50', '51-200', '200+'],
        },
      ],
    },
  },
] as const

export function getFormTemplate(templateId?: string | null): FormTemplateDefinition | undefined {
  if (!templateId) return undefined
  if (templateId === 'default') return DEFAULT_FORM_TEMPLATE
  return FORM_TEMPLATES.find((template) => template.id === templateId)
}
