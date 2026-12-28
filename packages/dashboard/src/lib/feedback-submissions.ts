export type FeedbackMetadata = Record<string, unknown>

export function normalizeFeedbackMetadata(metadata: unknown): FeedbackMetadata {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return {}
  }
  return metadata as FeedbackMetadata
}
