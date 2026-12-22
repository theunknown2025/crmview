import type { CrmStep } from '@/types'

export function parseStatusOptions(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean)
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return []
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean)
      }
    } catch {
      return trimmed
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    }
  }
  return []
}

export function stepStatusOptions(step: Pick<CrmStep, 'status_options'> | null | undefined): string[] {
  return parseStatusOptions(step?.status_options)
}

/** First status option is the default value used in CRM follow-up. */
export function defaultStepStatus(step: Pick<CrmStep, 'status_options'> | null | undefined): string {
  return stepStatusOptions(step)[0] ?? ''
}

export function isDoneStatus(status: string) {
  return /^(done|terminé|terminee|terminée|complete|completed)$/i.test(status.trim())
}

export function isBlockedStatus(status: string) {
  return /(block|bloqu|unavailable|inavailable|indispon)/i.test(status.trim())
}

export function isProgressStatus(status: string) {
  return /(en cours|in progress|progress|ongoing)/i.test(status.trim())
}

export function statusToneClass(status: string) {
  if (isDoneStatus(status)) return 'status-done'
  if (isProgressStatus(status)) return 'status-progress'
  if (isBlockedStatus(status)) return 'status-blocked'
  return 'status-idle'
}
