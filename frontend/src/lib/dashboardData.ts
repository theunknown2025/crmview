import { pb, listWhereIn } from '@/lib/pocketbase'
import {
  approvalSegments,
  deliverableFollowUp,
  latestApprovedByPrestataire,
  pct,
  sessionFollowUp,
  sessionTitle,
  sessionWhen,
  stepSegments,
  stepSnapshot,
  submissionSegments,
  dayOf,
  type MeterRow,
  type Segment,
  type WeekPoint,
} from '@/lib/dashboardStats'
import { isToday } from 'date-fns'
import type {
  AppUser,
  Attendance,
  CrmLifecycle,
  CrmStep,
  FormationGroup,
  Module,
  Planning,
  Prestataire,
  PrestationElement,
  PrestationSubmission,
  Tpme,
  TpmeList,
  TpmeStepStatus,
} from '@/types'

export type StatTile = {
  label: string
  value: string
  hint: string
  tone?: 'success' | 'warning' | 'danger'
}

export type AlertItem = { tone: 'error' | 'info'; text: string }

export type UpcomingSession = {
  id: string
  title: string
  when: string
  state: 'saisie' | 'due' | 'planned'
}

export type LaggingTpme = {
  id: string
  name: string
  done: number
  total: number
  blocked: boolean
}

export type PrestataireView = {
  tiles: StatTile[]
  alerts: AlertItem[]
  stepSegments: Segment[]
  stepCenter: string
  hasMatrix: boolean
  stepRows: MeterRow[]
  crmSegments: Segment[]
  listSegments: Segment[]
  deliverableSegments: Segment[]
  deliverableRows: MeterRow[]
  presenceRows: MeterRow[]
  weeks: WeekPoint[]
  upcoming: UpcomingSession[]
  lagging: LaggingTpme[]
  allDone: boolean
}

export type AdminRow = {
  id: string
  name: string
  active: boolean
  tpmes: number
  done: number
  total: number
  blocked: number
  crmPending: number
  listsPending: number
  deliverables: string
}

export type AdminView = {
  tiles: StatTile[]
  alerts: AlertItem[]
  stepSegments: Segment[]
  stepCenter: string
  hasMatrix: boolean
  queueRows: MeterRow[]
  providerSegments: Segment[]
  crmSegments: Segment[]
  listSegments: Segment[]
  deliverableSegments: Segment[]
  presenceRows: MeterRow[]
  weeks: WeekPoint[]
  rows: AdminRow[]
}

type PrestataireBundle = {
  crm: CrmLifecycle[]
  lists: TpmeList[]
  tpmes: Tpme[]
  steps: CrmStep[]
  statuses: TpmeStepStatus[]
  groups: number
  members: number
  modules: number
  trainers: number
  elements: PrestationElement[]
  submissions: PrestationSubmission[]
  plannings: Planning[]
  attendances: Attendance[]
}

function own(pid: string) {
  return `prestataire_id = "${pid}"`
}

export async function loadPrestataireView(pid: string): Promise<PrestataireView> {
  const [crm, lists, tpmes, groups, modules, trainers, elements, submissions, plannings] =
    await Promise.all([
      pb.collection('crm_lifecycles').getFullList<CrmLifecycle>({
        filter: own(pid),
        sort: '-created',
      }),
      pb.collection('tpme_lists').getFullList<TpmeList>({ filter: own(pid) }),
      pb.collection('tpmes').getFullList<Tpme>({ filter: own(pid), sort: 'nom_entreprise' }),
      pb.collection('formation_groups').getFullList<FormationGroup>({ filter: own(pid) }),
      pb.collection('modules').getFullList<Module>({ filter: own(pid) }),
      pb.collection('users').getFullList<AppUser>({
        filter: `role = "formateur" && prestataire_id = "${pid}"`,
      }),
      pb.collection('prestation_elements').getFullList<PrestationElement>({ filter: own(pid) }),
      pb.collection('prestation_submissions').getFullList<PrestationSubmission>({
        filter: own(pid),
        sort: '-created',
      }),
      pb.collection('plannings').getFullList<Planning>({
        filter: own(pid),
        sort: 'date',
        expand: 'dispatching_id,dispatching_id.module_id,dispatching_id.group_id',
      }),
    ])

  const approved = crm.find((item) => item.status === 'approved')
  const [steps, statuses, attendances, members] = await Promise.all([
    approved
      ? pb.collection('crm_steps').getFullList<CrmStep>({
          filter: `lifecycle_id = "${approved.id}"`,
          sort: 'order',
        })
      : Promise.resolve([] as CrmStep[]),
    listWhereIn<TpmeStepStatus>(
      'tpme_step_status',
      'tpme_id',
      tpmes.map((item) => item.id),
    ),
    listWhereIn<Attendance>(
      'attendances',
      'planning_id',
      plannings.map((item) => item.id),
    ),
    listWhereIn<{ id: string }>('group_members', 'group_id', groups.map((item) => item.id)),
  ])

  return buildPrestataireView({
    crm,
    lists,
    tpmes,
    steps,
    statuses,
    groups: groups.length,
    members: members.length,
    modules: modules.length,
    trainers: trainers.length,
    elements,
    submissions,
    plannings,
    attendances,
  })
}

function buildPrestataireView(data: PrestataireBundle): PrestataireView {
  const steps = stepSnapshot(data.tpmes, data.steps, data.statuses)
  const sessions = sessionFollowUp(data.plannings, data.attendances)
  const deliverables = deliverableFollowUp(data.elements, data.submissions)
  const blocked = steps.perTpme.filter((item) => item.blocked).length
  const pendingCrm = data.crm.filter((item) => item.status === 'pending').length
  const pendingLists = data.lists.filter((item) => item.status === 'pending').length
  const waiting = pendingCrm + pendingLists + deliverables.waiting
  const donePct = pct(steps.counts['Terminé'], steps.total)
  const coveragePct = pct(sessions.covered, sessions.due)
  const alerts: AlertItem[] = []

  if (sessions.missingToday > 0) {
    alerts.push({
      tone: 'error',
      text:
        sessions.missingToday > 1
          ? `${sessions.missingToday} sessions du jour n’ont pas encore de présence.`
          : 'La session du jour n’a pas encore de présence.',
    })
  }
  if (blocked > 0) {
    alerts.push({
      tone: 'info',
      text:
        blocked > 1
          ? `${blocked} TPME ont au moins une étape bloquée.`
          : '1 TPME a au moins une étape bloquée.',
    })
  }
  if (waiting > 0) {
    alerts.push({
      tone: 'info',
      text:
        waiting > 1
          ? `${waiting} dossiers sont en attente de validation.`
          : '1 dossier est en attente de validation.',
    })
  }

  const lagging = [...steps.perTpme]
    .sort((a, b) => a.done / (a.total || 1) - b.done / (b.total || 1) || a.name.localeCompare(b.name))
    .slice(0, 8)

  return {
    tiles: [
      {
        label: 'TPME suivies',
        value: String(data.tpmes.length),
        hint: blocked ? `${blocked} avec une étape bloquée` : 'Aucune étape bloquée',
        tone: blocked ? 'danger' : undefined,
      },
      {
        label: 'Avancement étapes',
        value: steps.total ? `${donePct}%` : '—',
        hint: steps.total ? `${steps.counts['Terminé']}/${steps.total} cases terminées` : 'En attente d’un CRM approuvé',
        tone: 'success',
      },
      {
        label: 'Taux de présence',
        value: sessions.markedCount ? `${sessions.presencePct}%` : '—',
        hint: sessions.markedCount
          ? `${sessions.present} présents sur ${sessions.markedCount} marques`
          : 'Aucune présence saisie',
      },
      {
        label: 'Sessions couvertes',
        value: sessions.due ? `${coveragePct}%` : '—',
        hint: sessions.due
          ? `${sessions.covered}/${sessions.due} sessions échues`
          : 'Aucune session échue',
        tone: sessions.missingToday ? 'warning' : undefined,
      },
      {
        label: 'Livrables validés',
        value: deliverables.active ? `${deliverables.approved}/${deliverables.active}` : '0',
        hint: deliverables.waiting ? `${deliverables.waiting} encore en revue` : 'Rien en revue',
      },
      {
        label: 'Formation',
        value: String(data.groups),
        hint: `${data.members} participants · ${data.modules} modules · ${data.trainers} formateurs`,
      },
    ],
    alerts,
    stepSegments: stepSegments(steps.counts),
    stepCenter: steps.total ? `${donePct}%` : '—',
    hasMatrix: data.steps.length > 0 && data.tpmes.length > 0,
    stepRows: steps.perStep.map((step) => ({
      label: `${step.order}. ${step.name}`,
      value: step.done,
      max: step.total,
      detail: step.blocked
        ? `${step.done}/${step.total} · ${step.blocked} bloquée${step.blocked > 1 ? 's' : ''}`
        : `${step.done}/${step.total}`,
      color: step.blocked ? '#b42318' : '#2f6b4f',
    })),
    crmSegments: approvalSegments(data.crm),
    listSegments: approvalSegments(data.lists),
    deliverableSegments: submissionSegments(data.submissions),
    deliverableRows: [
      {
        label: 'Éléments couverts par un livrable validé',
        value: deliverables.approved,
        max: deliverables.active,
        detail: deliverables.active ? `${deliverables.approved}/${deliverables.active}` : 'Aucun élément',
        color: '#2f6b4f',
      },
    ],
    presenceRows: [
      {
        label: 'Présents parmi les marques',
        value: sessions.present,
        max: sessions.markedCount,
        detail: sessions.markedCount ? `${sessions.presencePct}%` : '—',
        color: '#1d5a7a',
      },
      {
        label: 'Sessions échues avec feuille de présence',
        value: sessions.covered,
        max: sessions.due,
        detail: sessions.due ? `${sessions.covered}/${sessions.due}` : '—',
        color: '#c45c26',
      },
    ],
    weeks: sessions.weeks,
    upcoming: sessions.upcoming.slice(0, 6).map((planning) => ({
      id: planning.id,
      title: sessionTitle(planning),
      when: sessionWhen(planning),
      state: sessions.marked.has(planning.id)
        ? 'saisie'
        : isToday(dayOf(planning.date))
          ? 'due'
          : 'planned',
    })),
    lagging,
    allDone: steps.perTpme.length > 0 && steps.perTpme.every((item) => item.total > 0 && item.done === item.total),
  }
}

export async function loadAdminView(): Promise<AdminView> {
  const [prestataires, crm, lists, tpmes, steps, submissions, elements, groups, trainers, plannings] =
    await Promise.all([
      pb.collection('prestataires').getFullList<Prestataire>({ sort: 'nom' }),
      pb.collection('crm_lifecycles').getFullList<CrmLifecycle>({ sort: '-created' }),
      pb.collection('tpme_lists').getFullList<TpmeList>(),
      pb.collection('tpmes').getFullList<Tpme>({ sort: 'nom_entreprise' }),
      pb.collection('crm_steps').getFullList<CrmStep>({ sort: 'order' }),
      pb.collection('prestation_submissions').getFullList<PrestationSubmission>({ sort: '-created' }),
      pb.collection('prestation_elements').getFullList<PrestationElement>(),
      pb.collection('formation_groups').getFullList<FormationGroup>(),
      pb.collection('users').getFullList<AppUser>({ filter: 'role = "formateur"' }),
      pb.collection('plannings').getFullList<Planning>({ sort: 'date' }),
    ])

  const [attendances, statuses] = await Promise.all([
    listWhereIn<Attendance>(
      'attendances',
      'planning_id',
      plannings.map((item) => item.id),
    ),
    listWhereIn<TpmeStepStatus>(
      'tpme_step_status',
      'tpme_id',
      tpmes.map((item) => item.id),
    ),
  ])

  const approved = latestApprovedByPrestataire(crm)
  const counts = { 'Non démarré': 0, 'En cours': 0, Terminé: 0, Bloqué: 0 }
  let cellTotal = 0
  let blockedTpme = 0

  const rows: AdminRow[] = prestataires.map((provider) => {
    const lifecycle = approved.get(provider.id)
    const providerSteps = steps.filter((step) => step.lifecycle_id === lifecycle?.id)
    const providerTpmes = tpmes.filter((tpme) => tpme.prestataire_id === provider.id)
    const snap = stepSnapshot(providerTpmes, providerSteps, statuses)
    cellTotal += snap.total
    for (const key of Object.keys(counts) as (keyof typeof counts)[]) counts[key] += snap.counts[key]
    const blocked = snap.perTpme.filter((item) => item.blocked).length
    blockedTpme += blocked
    const providerElements = elements.filter((item) => item.prestataire_id === provider.id)
    const providerSubs = submissions.filter((item) => item.prestataire_id === provider.id)
    const deliverables = deliverableFollowUp(providerElements, providerSubs)
    return {
      id: provider.id,
      name: provider.nom,
      active: provider.status === 'active',
      tpmes: providerTpmes.length,
      done: snap.counts.Terminé,
      total: snap.total,
      blocked,
      crmPending: crm.filter((item) => item.prestataire_id === provider.id && item.status === 'pending').length,
      listsPending: lists.filter((item) => item.prestataire_id === provider.id && item.status === 'pending').length,
      deliverables: deliverables.active ? `${deliverables.approved}/${deliverables.active}` : '—',
    }
  })

  rows.sort((a, b) => pct(a.done, a.total) - pct(b.done, b.total) || a.name.localeCompare(b.name))

  const sessions = sessionFollowUp(plannings, attendances)
  const deliverables = deliverableFollowUp(elements, submissions)
  const pendingCrm = crm.filter((item) => item.status === 'pending').length
  const pendingLists = lists.filter((item) => item.status === 'pending').length
  const queue = pendingCrm + pendingLists + deliverables.waiting
  const active = prestataires.filter((item) => item.status === 'active').length
  const donePct = pct(counts.Terminé, cellTotal)
  const alerts: AlertItem[] = []

  if (queue > 0) {
    alerts.push({
      tone: 'info',
      text:
        queue > 1
          ? `${queue} dossiers attendent une décision : CRM, listes PMO ou livrables.`
          : '1 dossier attend une décision.',
    })
  }
  if (blockedTpme > 0) {
    alerts.push({
      tone: 'error',
      text:
        blockedTpme > 1
          ? `${blockedTpme} TPME sont bloquées sur au moins une étape.`
          : '1 TPME est bloquée sur au moins une étape.',
    })
  }
  if (sessions.missingToday > 0) {
    alerts.push({
      tone: 'error',
      text:
        sessions.missingToday > 1
          ? `${sessions.missingToday} sessions du jour sont sans présence.`
          : '1 session du jour est sans présence.',
    })
  }

  return {
    tiles: [
      {
        label: 'Prestataires actifs',
        value: String(active),
        hint: `${prestataires.length - active} inactif${prestataires.length - active > 1 ? 's' : ''}`,
      },
      {
        label: 'File de validation',
        value: String(queue),
        hint: `${pendingCrm} CRM · ${pendingLists} listes · ${deliverables.waiting} livrables`,
        tone: queue ? 'warning' : undefined,
      },
      {
        label: 'TPME',
        value: String(tpmes.length),
        hint: blockedTpme ? `${blockedTpme} avec une étape bloquée` : 'Aucune étape bloquée',
        tone: blockedTpme ? 'danger' : undefined,
      },
      {
        label: 'Avancement global',
        value: cellTotal ? `${donePct}%` : '—',
        hint: cellTotal ? `${counts.Terminé}/${cellTotal} cases terminées` : 'Aucun CRM approuvé',
        tone: 'success',
      },
      {
        label: 'Présences',
        value: sessions.markedCount ? `${sessions.presencePct}%` : '—',
        hint: sessions.due
          ? `${sessions.covered}/${sessions.due} sessions échues couvertes`
          : 'Aucune session échue',
      },
      {
        label: 'Livrables validés',
        value: deliverables.active ? `${deliverables.approved}/${deliverables.active}` : '0',
        hint: `${groups.length} groupes · ${trainers.length} formateurs`,
      },
    ],
    alerts,
    stepSegments: stepSegments(counts),
    stepCenter: cellTotal ? `${donePct}%` : '—',
    hasMatrix: cellTotal > 0,
    queueRows: [
      {
        label: 'CRM en attente',
        value: pendingCrm,
        max: crm.length,
        detail: `${pendingCrm}/${crm.length}`,
        color: '#b7791f',
      },
      {
        label: 'Listes PMO en attente',
        value: pendingLists,
        max: lists.length,
        detail: `${pendingLists}/${lists.length}`,
        color: '#c45c26',
      },
      {
        label: 'Livrables à valider',
        value: deliverables.waiting,
        max: submissions.length,
        detail: `${deliverables.waiting}/${submissions.length}`,
        color: '#1d5a7a',
      },
    ],
    providerSegments: [
      { label: 'Actifs', value: active, color: '#2f6b4f' },
      { label: 'Inactifs', value: prestataires.length - active, color: '#c4b8a8' },
    ],
    crmSegments: approvalSegments(crm),
    listSegments: approvalSegments(lists),
    deliverableSegments: submissionSegments(submissions),
    presenceRows: [
      {
        label: 'Présents parmi les marques',
        value: sessions.present,
        max: sessions.markedCount,
        detail: sessions.markedCount ? `${sessions.presencePct}%` : '—',
        color: '#1d5a7a',
      },
      {
        label: 'Sessions échues avec feuille de présence',
        value: sessions.covered,
        max: sessions.due,
        detail: sessions.due ? `${sessions.covered}/${sessions.due}` : '—',
        color: '#c45c26',
      },
    ],
    weeks: sessions.weeks,
    rows,
  }
}

export type FormateurView = {
  tiles: StatTile[]
  alerts: AlertItem[]
  presenceRows: MeterRow[]
  weeks: WeekPoint[]
  upcoming: UpcomingSession[]
}

export async function loadFormateurView(pid: string): Promise<FormateurView> {
  const plannings = await pb.collection('plannings').getFullList<Planning>({
    filter: own(pid),
    sort: 'date',
    expand: 'dispatching_id,dispatching_id.module_id,dispatching_id.group_id',
  })
  const attendances = await listWhereIn<Attendance>(
    'attendances',
    'planning_id',
    plannings.map((item) => item.id),
  )
  const sessions = sessionFollowUp(plannings, attendances)
  const alerts: AlertItem[] = []
  if (sessions.missingToday > 0) {
    alerts.push({
      tone: 'error',
      text:
        sessions.missingToday > 1
          ? `${sessions.missingToday} sessions du jour attendent la feuille de présence.`
          : 'La session du jour attend la feuille de présence.',
    })
  }

  return {
    tiles: [
      {
        label: 'Sessions du jour',
        value: String(sessions.todayCount),
        hint: sessions.missingToday ? `${sessions.missingToday} sans présence` : 'Présences à jour',
        tone: sessions.missingToday ? 'warning' : 'success',
      },
      {
        label: 'Taux de présence',
        value: sessions.markedCount ? `${sessions.presencePct}%` : '—',
        hint: sessions.markedCount
          ? `${sessions.present} présents sur ${sessions.markedCount}`
          : 'Aucune présence saisie',
      },
      {
        label: 'Sessions à venir',
        value: String(sessions.upcoming.length),
        hint: sessions.due ? `${sessions.covered}/${sessions.due} échues couvertes` : 'Aucune session échue',
      },
      {
        label: 'Sessions planifiées',
        value: String(plannings.length),
        hint: 'Sur l’ensemble du planning',
      },
    ],
    alerts,
    presenceRows: [
      {
        label: 'Présents parmi les marques',
        value: sessions.present,
        max: sessions.markedCount,
        detail: sessions.markedCount ? `${sessions.presencePct}%` : '—',
        color: '#1d5a7a',
      },
      {
        label: 'Sessions échues avec feuille de présence',
        value: sessions.covered,
        max: sessions.due,
        detail: sessions.due ? `${sessions.covered}/${sessions.due}` : '—',
        color: '#c45c26',
      },
    ],
    weeks: sessions.weeks,
    upcoming: sessions.upcoming.slice(0, 6).map((planning) => ({
      id: planning.id,
      title: sessionTitle(planning),
      when: sessionWhen(planning),
      state: sessions.marked.has(planning.id)
        ? 'saisie'
        : isToday(dayOf(planning.date))
          ? 'due'
          : 'planned',
    })),
  }
}
