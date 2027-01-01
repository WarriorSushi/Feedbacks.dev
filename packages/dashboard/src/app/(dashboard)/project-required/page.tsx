import { ProjectRequiredEmpty } from '@/components/project-required-empty'

const FORM_COPY = {
  eyebrow: 'Form & templates',
  title: 'Create a project before designing a feedback form',
  description: 'A project supplies the browser-safe key, form templates, live preview, and inbox where responses arrive.',
}

const UPDATES_COPY = {
  eyebrow: 'Changelog',
  title: 'Create a project before publishing release notes',
  description: 'Release notes belong to a project so the right users see the right updates inside your product.',
}

const BOARD_COPY = {
  eyebrow: 'Public board',
  title: 'Create a project before opening a public board',
  description: 'Each public board is tied to one project, its feedback, and its visibility settings.',
}

const SETTINGS_COPY = {
  eyebrow: 'Project settings',
  title: 'Create a project before configuring project settings',
  description: 'A project keeps its domain, publishable key, form, changelog, and integrations together.',
}

const INSTALL_COPY = {
  eyebrow: 'Install & SDKs',
  title: 'Create a project before installing feedbacks.dev',
  description: 'Your project creates the exact web snippet, mobile SDK helpers, and a safe place to verify the connection.',
}

const INTEGRATIONS_COPY = {
  eyebrow: 'Integrations',
  title: 'Create a project before connecting another tool',
  description: 'Slack, Discord, GitHub, Linear, and custom webhooks are configured per project so every destination stays predictable.',
}

const API_COPY = {
  eyebrow: 'Remote MCP & API',
  title: 'Create a project before using Remote MCP or the API',
  description: 'Scoped API keys, MCP tools, and agent setup packets are bound to a project for safe, least-privilege access.',
}

const FEATURE_COPY: Record<string, { eyebrow: string; title: string; description: string }> = {
  // Simple sidebar labels
  Feedbacks: FORM_COPY,
  'Feedbacks Form': FORM_COPY,
  'Board Designer': BOARD_COPY,
  'Feedback Form': FORM_COPY,
  'Public Board': BOARD_COPY,
  Updates: UPDATES_COPY,
  Install: INSTALL_COPY,
  'API & AI': API_COPY,
  Webhooks: INTEGRATIONS_COPY,
  'Top Issues': {
    eyebrow: 'Top Issues',
    title: 'Create a project before viewing top issues',
    description: 'Feedback clusters ranked by customer revenue appear here once a project collects reports.',
  },
  'Project Settings': SETTINGS_COPY,
  // Current & legacy aliases preserved for bookmarks, deep links, and tests
  'Form & templates': FORM_COPY,
  'Install & SDKs': INSTALL_COPY,
  'Public board': BOARD_COPY,
  Changelog: UPDATES_COPY,
  'Remote MCP & API': API_COPY,
  Integrations: INTEGRATIONS_COPY,
  'Project settings': SETTINGS_COPY,
  'Customize form': FORM_COPY,
  'Updates for users': UPDATES_COPY,
  'Public feedback board': BOARD_COPY,
  'Project overview': SETTINGS_COPY,
  'Install & test': INSTALL_COPY,
  'API & MCP': API_COPY,
}

export default async function ProjectRequiredPage({
  searchParams,
}: {
  searchParams: Promise<{ feature?: string }>
}) {
  const { feature } = await searchParams
  const copy = FEATURE_COPY[feature || ''] || {
    eyebrow: 'Project required',
    title: 'Create your first project to continue',
    description: 'Projects keep installation, feedback, public updates, and integrations together.',
  }

  return <ProjectRequiredEmpty {...copy} />
}
