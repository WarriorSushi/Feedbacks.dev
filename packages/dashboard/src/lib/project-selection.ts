export const CURRENT_PROJECT_COOKIE = 'feedbacks_current_project'

export type ShortcutSearchParams = Record<string, string | string[] | undefined>

export function getSelectedProject<T extends { id: string }>(
  projects: T[],
  selectedProjectId?: string,
): T | undefined {
  return projects.find((project) => project.id === selectedProjectId) || projects[0]
}

function firstParamValue(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined
  if (Array.isArray(value)) {
    const first = value.find((entry) => typeof entry === 'string' && entry.trim().length > 0)
    return first?.trim() || undefined
  }
  return undefined
}

export function resolveRequestedProjectId(
  params?: ShortcutSearchParams,
  fallbackCookieProjectId?: string,
): string | undefined {
  return (
    firstParamValue(params?.projectId) ||
    firstParamValue(params?.project) ||
    fallbackCookieProjectId
  )
}

export function buildProjectShortcutPath(
  basePath: string,
  params?: ShortcutSearchParams,
): string {
  if (!params) return basePath
  const query = new URLSearchParams()
  for (const [key, rawValue] of Object.entries(params)) {
    if (key === 'projectId' || key === 'project' || rawValue === undefined) continue
    if (Array.isArray(rawValue)) {
      for (const item of rawValue) {
        if (typeof item === 'string') query.append(key, item)
      }
    } else if (typeof rawValue === 'string') {
      query.set(key, rawValue)
    }
  }
  const qs = query.toString()
  if (!qs) return basePath
  return `${basePath}${basePath.includes('?') ? '&' : '?'}${qs}`
}
