import {
  endOfWeek,
  format,
  isToday,
  isWithinInterval,
  parseISO,
  startOfDay,
  startOfWeek,
  subWeeks,
} from 'date-fns'
import {
  defaultStepStatus,
  isBlockedStatus,
  isDoneStatus,
  isProgressStatus,
} from '@/lib/crmStatus'
import type {
  Attendance,
  CrmLifecycle,
  CrmStep,
  Planning,
  PrestationElement,
  PrestationSubmission,
  Tpme,
  TpmeStepStatus,
} from '@/types'

export type Segment = { label: string; value: number; color: string }
export type MeterRow = { label: string; value: number; max: number; detail?: string; color?: string }
export type WeekPoint = { label: string; value: number }

export const STEP_ORDER = ['Non démarré', 'En cours', 'Terminé', 'Bloqué'] as const
export const APPROVAL_ORDER = ['draft', 'pending', 'approved', 'rejected'] as const

const STEP_COLORS: Record<(typeof STEP_ORDER)[number], string> = {
  'Non démarré': '#c4b8a8',
  'En cours': '#1d5a7a',
  Terminé: '#2f6b4f',
  Bloqué: '#b42318',
}

const APPROVAL_COLORS: Record<(typeof APPROVAL_ORDER)[number], string> = {
  draft: '#8d867c',
  pending: '#b7791f',
  approved: '#2f6b4f',
  rejected: '#b42318',
}

const APPROVAL_LABELS: Record<(typeof APPROVAL_ORDER)[number], string> = {
  draft: 'Brouillon',
  pending: 'En attente',
  approved: 'Approuvé',
  rejected: 'Rejeté',
}

const SUBMISSION_ORDER = ['submitted', 'approved', 'rejected'] as const
const SUBMISSION_COLORS: Record<(typeof SUBMISSION_ORDER)[number], string> = {
  submitted: '#b7791f',
  approved: '#2f6b4f',
  rejected: '#b42318',
}
const SUBMISSION_LABELS: Record<(typeof SUBMISSION_ORDER)[number], string> = {
  submitted: 'À valider',
  approved: 'Validé',
  rejected: 'Rejeté',
}

export function pct(part: number, total: number) {
  if (!total) return 0
  return Math.round((part / total) * 100)
}

export function dayOf(value: string) {
  return parseISO(value.slice(0, 10))
}

export function approvalSegments(items: { status: string }[]): Segment[] {
  return APPROVAL_ORDER.map((status) => ({
    label: APPROVAL_LABELS[status],
    value: items.filter((item) => item.status === status).length,
    color: APPROVAL_COLORS[status],
  }))
}

export function submissionSegments(items: { status: string }[]): Segment[] {
  return SUBMISSION_ORDER.map((status) => ({
    label: SUBMISSION_LABELS[status],
    value: items.filter((item) => item.status === status).length,
    color: SUBMISSION_COLORS[status],
  }))
}

type StampedStatus = TpmeStepStatus & { updated?: string }

function normalizeStepStatus(raw: string): (typeof STEP_ORDER)[number] {
  if ((STEP_ORDER as readonly string[]).includes(raw)) {
    return raw as (typeof STEP_ORDER)[number]
  }
  if (isDoneStatus(raw)) return 'Terminé'
  if (isBlockedStatus(raw)) return 'Bloqué'
  if (isProgressStatus(raw)) return 'En cours'
  return 'Non démarré'
}

export function latestApprovedByPrestataire(lifecycles: CrmLifecycle[]) {
  const map = new Map<string, CrmLifecycle>()
  const approved = lifecycles
    .filter((item) => item.status === 'approved')
    .sort((a, b) => b.created.localeCompare(a.created))
  for (const item of approved) {
    if (!map.has(item.prestataire_id)) map.set(item.prestataire_id, item)
  }
  return map
}

export function stepSnapshot(tpmes: Tpme[], steps: CrmStep[], statuses: TpmeStepStatus[]) {
  const stepIds = new Set(steps.map((step) => step.id))
  const tpmeIds = new Set(tpmes.map((tpme) => tpme.id))
  const cells = new Map<string, string>()
  const ordered = [...(statuses as StampedStatus[])]
    .filter((item) => tpmeIds.has(item.tpme_id) && stepIds.has(item.step_id) && !item.substep_id)
    .sort((a, b) => (a.updated || '').localeCompare(b.updated || ''))
  for (const item of ordered) cells.set(`${item.tpme_id}:${item.step_id}`, item.status)

  const counts: Record<(typeof STEP_ORDER)[number], number> = {
    'Non démarré': 0,
    'En cours': 0,
    Terminé: 0,
    Bloqué: 0,
  }

  const perStep = steps.map((step) => ({
    id: step.id,
    name: step.name,
    order: step.order,
    done: 0,
    blocked: 0,
    total: tpmes.length,
  }))
  const perTpme = tpmes.map((tpme) => ({
    id: tpme.id,
    name: tpme.nom_entreprise,
    done: 0,
    blocked: false,
    total: steps.length,
  }))

  tpmes.forEach((tpme, tpmeIndex) => {
    steps.forEach((step, stepIndex) => {
      const raw = cells.get(`${tpme.id}:${step.id}`) || defaultStepStatus(step)
      const status = normalizeStepStatus(raw)
      counts[status] += 1
      if (status === 'Terminé') {
        perStep[stepIndex].done += 1
        perTpme[tpmeIndex].done += 1
      }
      if (status === 'Bloqué') {
        perStep[stepIndex].blocked += 1
        perTpme[tpmeIndex].blocked = true
      }
    })
  })

  const total = tpmes.length * steps.length
  return { counts, total, perStep, perTpme, cells }
}

export function stepSegments(counts: Record<(typeof STEP_ORDER)[number], number>): Segment[] {
  return STEP_ORDER.map((label) => ({
    label,
    value: counts[label],
    color: STEP_COLORS[label],
  }))
}

export function weeklyCounts(dates: string[], weeks = 8): WeekPoint[] {
  const today = startOfDay(new Date())
  const points: WeekPoint[] = []
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const from = startOfWeek(subWeeks(today, i), { weekStartsOn: 1 })
    const to = endOfWeek(from, { weekStartsOn: 1 })
    const value = dates.filter((valueDate) =>
      isWithinInterval(dayOf(valueDate), { start: from, end: to }),
    ).length
    points.push({ label: format(from, 'dd/MM'), value })
  }
  return points
}

export function sessionFollowUp(plannings: Planning[], attendances: Attendance[]) {
  const today = startOfDay(new Date())
  const marked = new Set(attendances.map((item) => item.planning_id))
  const due = plannings.filter((item) => dayOf(item.date) <= today)
  const todaySessions = plannings.filter((item) => isToday(dayOf(item.date)))
  const upcoming = [...plannings]
    .filter((item) => dayOf(item.date) >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time))
  const present = attendances.filter((item) => item.present).length
  return {
    present,
    markedCount: attendances.length,
    presencePct: pct(present, attendances.length),
    due: due.length,
    covered: due.filter((item) => marked.has(item.id)).length,
    missingToday: todaySessions.filter((item) => !marked.has(item.id)).length,
    todayCount: todaySessions.length,
    upcoming,
    marked,
    weeks: weeklyCounts(plannings.map((item) => item.date)),
  }
}

export function deliverableFollowUp(elements: PrestationElement[], submissions: PrestationSubmission[]) {
  const active = elements.filter((item) => item.active !== false)
  const latest = new Map<string, PrestationSubmission>()
  const ordered = [...submissions].sort((a, b) => {
    const left = (a as PrestationSubmission & { created?: string }).created || a.reviewed_at || ''
    const right = (b as PrestationSubmission & { created?: string }).created || b.reviewed_at || ''
    return right.localeCompare(left)
  })
  for (const item of ordered) {
    if (!latest.has(item.element_id)) latest.set(item.element_id, item)
  }
  const approved = active.filter((item) => latest.get(item.id)?.status === 'approved').length
  return {
    active: active.length,
    approved,
    coveragePct: pct(approved, active.length),
    waiting: submissions.filter((item) => item.status === 'submitted').length,
    rejected: submissions.filter((item) => item.status === 'rejected').length,
  }
}

export function sessionTitle(planning: Planning) {
  const dispatch = planning.expand?.dispatching_id
  const moduleName = dispatch?.expand?.module_id?.name
  const groupName = dispatch?.expand?.group_id?.name
  if (moduleName && groupName) return `${moduleName} · ${groupName}`
  return moduleName || groupName || planning.location || 'Session'
}

export function sessionWhen(planning: Planning) {
  return `${format(dayOf(planning.date), 'dd/MM/yyyy')} · ${planning.start_time}–${planning.end_time}`
}
