import type { WidgetSubmissionContext } from './widget-install'
import type { FeedbacksIdentifyPayload, WidgetTelemetryPayload } from './mcp'

export * from './widget-install'
export * from './form-templates'
export * from './plans'
export * from './product-updates'
export * from './mcp'

export type FeedbackType = 'bug' | 'idea' | 'praise' | 'question'
export type FeedbackStatus = 'new' | 'reviewed' | 'planned' | 'in_progress' | 'closed'
export type FeedbackPriority = 'low' | 'medium' | 'high' | 'critical'

export interface MobileContextPayload {
  platform?: 'ios' | 'android'
  device?: string
  os_version?: string
  app_version?: string
  build_number?: string
  locale?: string
  screen?: string
}

export interface FeedbackSubmission {
  apiKey: string
  message: string
  email?: string
  url: string
  userAgent: string
  type?: FeedbackType
  rating?: number
  priority?: FeedbackPriority
  tags?: string[]
  screenshot?: string
  turnstileToken?: string
  hcaptchaToken?: string
  submissionId?: string
  submissionContext?: WidgetSubmissionContext
  screenshotCaptureErrorCode?: string
  screenshotCaptureErrorMessage?: string
  screenshotCaptureRenderer?: string
  telemetry?: WidgetTelemetryPayload
  customer?: FeedbacksIdentifyPayload
  customFields?: Record<string, string | boolean>
  mobile?: MobileContextPayload
}

export type FeedbackData = FeedbackSubmission

export interface FeedbackResponse {
  success: boolean
  id?: string
  error?: string
}
