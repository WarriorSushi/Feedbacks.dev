import type { WebhookDeliveryPayload } from './webhook-payloads'

function isDigest(
  payload: WebhookDeliveryPayload,
): payload is Extract<WebhookDeliveryPayload, { event: 'feedback.digest' }> {
  return payload.event === 'feedback.digest'
}

export function clampWebhookText(value: string | null | undefined, maxChars: number): string {
  const text = (value ?? '').trim()
  if (text.length <= maxChars) return text
  return `${text.slice(0, Math.max(0, maxChars - 3))}...`
}

export function escapeSlackMrkdwn(value: string | null | undefined): string {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function buildSlackBody(payload: WebhookDeliveryPayload) {
  const safeProject = escapeSlackMrkdwn(clampWebhookText(payload.project.name, 120))
  if (isDigest(payload)) {
    const sample = payload.feedbacks.slice(0, 5)
    return {
      text: clampWebhookText(`${payload.count} feedback items on ${payload.project.name}`, 280),
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*${payload.count} feedback items* on *${safeProject}*`,
          },
        },
        ...sample.map((item) => {
          const itemType = escapeSlackMrkdwn(item.type ?? 'feedback')
          const priorityTag = item.priority ? ` [${escapeSlackMrkdwn(item.priority)}]` : ''
          const msg = escapeSlackMrkdwn(clampWebhookText(item.message ?? '', 480))
          return {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: clampWebhookText(`• *${itemType}*${priorityTag}: ${msg}`, 2900),
            },
          }
        }),
      ],
    }
  }

  const f = payload.feedback
  const itemType = escapeSlackMrkdwn(f.type ?? 'feedback')
  const header = `*New ${itemType}* on *${safeProject}*\n`
  const maxMsg = Math.max(200, 2900 - header.length)
  const safeMessage = clampWebhookText(escapeSlackMrkdwn(f.message ?? ''), maxMsg)
  const safeEmail = f.email ? clampWebhookText(escapeSlackMrkdwn(f.email), 240) : ''
  const ratingStars = f.rating ? '⭐'.repeat(Math.max(1, Math.min(5, Math.round(f.rating)))) : ''

  return {
    text: clampWebhookText(`New ${f.type ?? 'feedback'} on ${payload.project.name}`, 280),
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `${header}${safeMessage}`,
        },
      },
      ...(safeEmail ? [{ type: 'context', elements: [{ type: 'mrkdwn', text: `From: ${safeEmail}` }] }] : []),
      ...(ratingStars ? [{ type: 'context', elements: [{ type: 'mrkdwn', text: `Rating: ${ratingStars}` }] }] : []),
    ],
  }
}

export function buildDiscordBody(payload: WebhookDeliveryPayload) {
  const projectName = clampWebhookText(payload.project.name, 120)
  if (isDigest(payload)) {
    const description = clampWebhookText(
      payload.feedbacks
        .slice(0, 8)
        .map((item) => `• **${item.type ?? 'feedback'}**: ${clampWebhookText(item.message ?? '', 420)}`)
        .join('\n'),
      3900,
    )
    return {
      content: clampWebhookText(`${payload.count} feedback items on **${projectName}**`, 1900),
      embeds: [
        {
          title: 'Feedback digest',
          description,
          color: 0x22c55e,
          fields: [
            { name: 'Items', value: String(payload.count), inline: true },
            {
              name: 'Window',
              value: clampWebhookText(`${payload.window.start} to ${payload.window.end}`, 1000),
              inline: false,
            },
          ],
          timestamp: payload.timestamp,
        },
      ],
    }
  }

  const f = payload.feedback
  const ratingStars = f.rating ? '⭐'.repeat(Math.max(1, Math.min(5, Math.round(f.rating)))) : ''
  return {
    content: clampWebhookText(`New ${f.type ?? 'feedback'} on **${projectName}**`, 1900),
    embeds: [
      {
        title: clampWebhookText(`${f.type ?? 'Feedback'}${f.priority ? ` [${f.priority}]` : ''}`, 250),
        description: clampWebhookText(f.message ?? '', 3900),
        color: f.type === 'bug' ? 0xff0000 : f.type === 'idea' ? 0x00bfff : 0x00cc00,
        fields: [
          ...(f.email ? [{ name: 'Email', value: clampWebhookText(f.email, 1000), inline: true }] : []),
          ...(ratingStars ? [{ name: 'Rating', value: ratingStars, inline: true }] : []),
          ...(f.url ? [{ name: 'URL', value: clampWebhookText(f.url, 1000), inline: false }] : []),
        ],
        timestamp: payload.timestamp,
      },
    ],
  }
}

export function parseGitHubRepoSlug(repoSlug: string): { owner: string; repo: string } {
  const parts = (repoSlug || '').trim().split('/').map((part) => part.trim())
  if (parts.length !== 2 || !parts[0] || !parts[1] || parts[0] === '.' || parts[0] === '..' || parts[1] === '.' || parts[1] === '..') {
    throw new Error('Invalid GitHub repository format (expected owner/repo)')
  }
  return { owner: parts[0], repo: parts[1] }
}

export function buildGitHubIssuePayload(
  payload: WebhookDeliveryPayload,
  rawLabels?: string,
): { title: string; body: string; labels: string[] } {
  const baseLabels = rawLabels
    ? rawLabels.split(',').map((label) => label.trim()).filter(Boolean)
    : []

  if (isDigest(payload)) {
    const labels = Array.from(new Set([...baseLabels, 'feedback']))
    const body = clampWebhookText(
      [
        `**Feedback digest from ${payload.project.name}**`,
        '',
        `Window: ${payload.window.start} to ${payload.window.end}`,
        '',
        ...payload.feedbacks.map((item, index) => (
          `${index + 1}. **${item.type ?? 'feedback'}**${item.priority ? ` [${item.priority}]` : ''}: ${clampWebhookText(item.message ?? '', 1200)}`
        )),
      ].join('\n'),
      60_000,
    )
    const title = clampWebhookText(
      `[feedback digest] ${payload.count} items from ${payload.project.name}`.replace(/[\r\n]+/g, ' '),
      240,
    )
    return { title, body, labels }
  }

  const f = payload.feedback
  const labels = Array.from(new Set([...baseLabels, ...(f.type ? [f.type] : [])]))
  const singleLineHeadline = (f.message ?? '').replace(/[\r\n]+/g, ' ').trim()
  const title = clampWebhookText(`[${f.type ?? 'feedback'}] ${singleLineHeadline || 'New report'}`, 120)
  const metaLines = [
    f.email ? `- Email: ${f.email}` : '',
    f.url ? `- URL: ${f.url}` : '',
    f.rating ? `- Rating: ${f.rating}/5` : '',
  ].filter(Boolean)
  const body = clampWebhookText(
    [
      `**Feedback from ${payload.project.name}**`,
      '',
      f.message ?? '',
      ...(metaLines.length > 0 ? ['', ...metaLines] : []),
    ].join('\n'),
    60_000,
  )
  return { title, body, labels }
}
