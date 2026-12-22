import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import {
  defaultStepStatus,
  isDoneStatus,
  statusToneClass,
  stepStatusOptions,
} from '@/lib/crmStatus'
import { pb } from '@/lib/pocketbase'
import type {
  CrmLifecycle,
  CrmProgress,
  CrmStep,
  CrmStepProgress,
  FormationGroup,
  GroupMember,
  Tpme,
  TpmeStepStatus,
} from '@/types'

type PageTab = 'suivi' | 'en_cours'

type TpmeColumnKey =
  | 'code'
  | 'ice'
  | 'nom_entreprise'
  | 'secteur'
  | 'forme_juridique'
  | 'province'
  | 'tribunal'
  | 'tel'
  | 'email'

const TPME_COLUMNS: Array<{ key: TpmeColumnKey; label: string }> = [
  { key: 'code', label: 'ID' },
  { key: 'ice', label: 'ICE' },
  { key: 'nom_entreprise', label: 'Nom d’entreprise' },
  { key: 'secteur', label: 'Secteur' },
  { key: 'forme_juridique', label: 'Forme juridique' },
  { key: 'province', label: 'Province' },
  { key: 'tribunal', label: 'Tribunal' },
  { key: 'tel', label: 'Tél' },
  { key: 'email', label: 'Email' },
]

const DEFAULT_COLUMNS: TpmeColumnKey[] = ['code', 'ice', 'nom_entreprise']
const COLUMNS_STORAGE_KEY = 'beatriz-suivi-tpme-columns'
const PAGE_SIZE_OPTIONS = [5, 25, 50] as const

type SortKey = 'code' | 'nom_entreprise'
type SortDir = 'asc' | 'desc'
type TableSort = { key: SortKey; dir: SortDir }

const DEFAULT_SORT: TableSort = { key: 'nom_entreprise', dir: 'asc' }

function displayValue(value?: string) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : '—'
}

function nextSort(current: TableSort, key: SortKey): TableSort {
  if (current.key === key) {
    return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
  }
  return { key, dir: 'asc' }
}

function sortTpmes(rows: Tpme[], sort: TableSort) {
  const factor = sort.dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const left = (sort.key === 'code' ? a.code : a.nom_entreprise)?.trim() || ''
    const right = (sort.key === 'code' ? b.code : b.nom_entreprise)?.trim() || ''
    if (!left && !right) return 0
    if (!left) return 1
    if (!right) return -1
    return left.localeCompare(right, 'fr', { numeric: true, sensitivity: 'base' }) * factor
  })
}

function isAchievedStatus(step: CrmStep, status: string) {
  const value = status.trim()
  if (!value) return false
  if (isDoneStatus(value)) return true
  const options = stepStatusOptions(step)
  return options.length > 1 && value === options[options.length - 1]
}

function computeProgress(
  tpmes: Tpme[],
  steps: CrmStep[],
  statusMap: Record<string, string>,
) {
  let total = 0
  let achieved = 0
  const stepProgress: CrmStepProgress[] = steps.map((step) => ({
    step_id: step.id,
    step_name: step.name,
    order: step.order,
    total: 0,
    achieved: 0,
    percent: 0,
  }))

  for (const tpme of tpmes) {
    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i]
      total += 1
      stepProgress[i].total += 1
      const key = `${tpme.id}:${step.id}`
      const options = stepStatusOptions(step)
      const fallback = defaultStepStatus(step)
      const raw = statusMap[key]
      const value = raw && options.includes(raw) ? raw : fallback
      if (isAchievedStatus(step, value)) {
        achieved += 1
        stepProgress[i].achieved += 1
      }
    }
  }

  for (const row of stepProgress) {
    row.percent = row.total === 0 ? 0 : Math.round((row.achieved / row.total) * 100)
  }

  const percent = total === 0 ? 0 : Math.round((achieved / total) * 100)
  return { total_cells: total, achieved_cells: achieved, percent, step_progress: stepProgress }
}

function normalizeStepProgress(value: unknown): CrmStepProgress[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const row = item as Record<string, unknown>
      const stepId = typeof row.step_id === 'string' ? row.step_id : ''
      const stepName = typeof row.step_name === 'string' ? row.step_name : ''
      if (!stepId && !stepName) return null
      const total = Number(row.total) || 0
      const achieved = Number(row.achieved) || 0
      const percent =
        typeof row.percent === 'number'
          ? row.percent
          : total === 0
            ? 0
            : Math.round((achieved / total) * 100)
      return {
        step_id: stepId,
        step_name: stepName || `Étape`,
        order: Number(row.order) || 0,
        total,
        achieved,
        percent: Math.min(100, Math.max(0, percent)),
      } satisfies CrmStepProgress
    })
    .filter((item): item is CrmStepProgress => Boolean(item))
    .sort((a, b) => a.order - b.order)
}

function CompactSortTh({
  label,
  sortKey,
  sort,
  onSort,
  className,
}: {
  label: string
  sortKey: SortKey
  sort: TableSort
  onSort: (key: SortKey) => void
  className?: string
}) {
  const active = sort.key === sortKey
  return (
    <th
      className={className}
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        className={`sort-th sort-th-compact${active ? ' is-active' : ''}`}
        onClick={() => onSort(sortKey)}
        title={
          sortKey === 'code'
            ? 'Classer par ID (croissant / décroissant)'
            : 'Classer par nom (A → Z / Z → A)'
        }
      >
        <span>{label}</span>
        <span className="sort-th-arrow" aria-hidden="true">
          {active ? (sort.dir === 'asc' ? '↑' : '↓') : '⇅'}
        </span>
      </button>
    </th>
  )
}

function loadSavedColumns(): TpmeColumnKey[] {
  try {
    const raw = localStorage.getItem(COLUMNS_STORAGE_KEY)
    if (!raw) return DEFAULT_COLUMNS
    const parsed = JSON.parse(raw) as string[]
    const valid = parsed.filter((key): key is TpmeColumnKey =>
      TPME_COLUMNS.some((column) => column.key === key),
    )
    return valid.length > 0 ? valid : DEFAULT_COLUMNS
  } catch {
    return DEFAULT_COLUMNS
  }
}

export function PmoSuiviPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<PageTab>('suivi')
  const [groups, setGroups] = useState<FormationGroup[]>([])
  const [crms, setCrms] = useState<CrmLifecycle[]>([])
  const [allTpmes, setAllTpmes] = useState<Tpme[]>([])
  const [progressList, setProgressList] = useState<CrmProgress[]>([])
  const [groupId, setGroupId] = useState('')
  const [crmId, setCrmId] = useState('')
  const [members, setMembers] = useState<GroupMember[]>([])
  const [steps, setSteps] = useState<CrmStep[]>([])
  const [statuses, setStatuses] = useState<Record<string, string>>({})
  const [visibleColumns, setVisibleColumns] = useState<TpmeColumnKey[]>(loadSavedColumns)
  const [showColumnPicker, setShowColumnPicker] = useState(false)
  const [savingKey, setSavingKey] = useState('')
  const [savingProgress, setSavingProgress] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZE_OPTIONS)[number]>(25)
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<TableSort>(DEFAULT_SORT)

  async function loadProgress(pid: string) {
    const list = await pb.collection('crm_progress').getFullList<CrmProgress>({
      filter: `prestataire_id = "${pid}"`,
      sort: '-updated',
      expand: 'group_id,crm_id',
    })
    setProgressList(list)
  }

  useEffect(() => {
    if (!user?.prestataire_id) return
    async function bootstrap() {
      const pid = user!.prestataire_id!
      setError('')
      try {
        const [groupList, crmList, tpmeList] = await Promise.all([
          pb.collection('formation_groups').getFullList<FormationGroup>({
            filter: `prestataire_id = "${pid}"`,
            sort: 'name',
          }),
          pb.collection('crm_lifecycles').getFullList<CrmLifecycle>({
            filter: `prestataire_id = "${pid}" && status = "approved"`,
            sort: '-created',
          }),
          pb.collection('tpmes').getFullList<Tpme>({
            filter: `prestataire_id = "${pid}"`,
            sort: 'nom_entreprise',
          }),
        ])
        setGroups(groupList)
        setCrms(crmList)
        setAllTpmes(tpmeList)
        await loadProgress(pid)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Chargement impossible')
      }
    }
    bootstrap().catch(console.error)
  }, [user?.prestataire_id])

  useEffect(() => {
    localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(visibleColumns))
  }, [visibleColumns])

  useEffect(() => {
    if (!groupId) {
      setMembers([])
      return
    }
    setLoading(true)
    pb.collection('group_members')
      .getFullList<GroupMember>({
        filter: `group_id = "${groupId}"`,
        sort: 'nom_entreprise',
      })
      .then(setMembers)
      .catch((err) => {
        console.error(err)
        setMembers([])
        setError(err instanceof Error ? err.message : 'Chargement du groupe impossible')
      })
      .finally(() => setLoading(false))
  }, [groupId])

  useEffect(() => {
    if (!crmId) {
      setSteps([])
      return
    }
    setLoading(true)
    pb.collection('crm_steps')
      .getFullList<CrmStep>({
        filter: `lifecycle_id = "${crmId}"`,
        sort: 'order',
      })
      .then(setSteps)
      .catch((err) => {
        console.error(err)
        setSteps([])
        setError(err instanceof Error ? err.message : 'Chargement du CRM impossible')
      })
      .finally(() => setLoading(false))
  }, [crmId])

  const groupTpmes = useMemo(() => {
    if (!groupId || members.length === 0) return []
    const iceSet = new Set(members.map((member) => member.ice.trim().toLowerCase()).filter(Boolean))
    return allTpmes.filter((tpme) => iceSet.has(tpme.ice.trim().toLowerCase()))
  }, [allTpmes, groupId, members])

  const sortedTpmes = useMemo(() => sortTpmes(groupTpmes, sort), [groupTpmes, sort])

  const totalPages = Math.max(1, Math.ceil(sortedTpmes.length / pageSize))
  const currentPage = Math.min(page, totalPages)

  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return sortedTpmes.slice(start, start + pageSize)
  }, [sortedTpmes, currentPage, pageSize])

  useEffect(() => {
    if (groupTpmes.length === 0 || steps.length === 0) {
      setStatuses({})
      return
    }
    const ids = groupTpmes.map((tpme) => tpme.id)
    const filter = ids.map((id) => `tpme_id = "${id}"`).join(' || ')
    pb.collection('tpme_step_status')
      .getFullList<TpmeStepStatus>({ filter })
      .then((list) => {
        const map: Record<string, string> = {}
        for (const item of list) map[`${item.tpme_id}:${item.step_id}`] = item.status
        setStatuses(map)
      })
      .catch(console.error)
  }, [groupTpmes, steps])

  const selectedColumns = useMemo(
    () => TPME_COLUMNS.filter((column) => visibleColumns.includes(column.key)),
    [visibleColumns],
  )

  const matrixReady = Boolean(groupId && crmId && groupTpmes.length > 0 && steps.length > 0)

  const liveProgress = useMemo(
    () => computeProgress(groupTpmes, steps, statuses),
    [groupTpmes, steps, statuses],
  )

  function toggleColumn(key: TpmeColumnKey) {
    setVisibleColumns((prev) => {
      if (prev.includes(key)) {
        if (prev.length <= 1) return prev
        return prev.filter((item) => item !== key)
      }
      return [...prev, key]
    })
  }

  async function upsertStatus(tpmeId: string, stepId: string, status: string) {
    if (!user) return
    const existing = await pb.collection('tpme_step_status').getFullList<TpmeStepStatus>({
      filter: `tpme_id = "${tpmeId}" && step_id = "${stepId}"`,
    })
    if (existing[0]) {
      await pb.collection('tpme_step_status').update(existing[0].id, {
        status,
        updated_by: user.id,
      })
    } else {
      await pb.collection('tpme_step_status').create({
        tpme_id: tpmeId,
        step_id: stepId,
        status,
        updated_by: user.id,
      })
    }
  }

  async function setStatus(tpmeId: string, stepId: string, status: string) {
    if (!user) return
    const key = `${tpmeId}:${stepId}`
    setSavingKey(key)
    try {
      await upsertStatus(tpmeId, stepId, status)
      setStatuses((prev) => ({ ...prev, [key]: status }))
    } finally {
      setSavingKey('')
    }
  }

  async function saveProgress() {
    if (!user?.prestataire_id || !groupId || !crmId || !matrixReady) return
    setSavingProgress(true)
    setError('')
    setMessage('')
    try {
      const nextStatuses = { ...statuses }
      for (const tpme of groupTpmes) {
        for (const step of steps) {
          const key = `${tpme.id}:${step.id}`
          const options = stepStatusOptions(step)
          const fallback = defaultStepStatus(step)
          const raw = nextStatuses[key]
          const value = raw && options.includes(raw) ? raw : fallback
          if (!value) continue
          await upsertStatus(tpme.id, step.id, value)
          nextStatuses[key] = value
        }
      }
      setStatuses(nextStatuses)

      const summary = computeProgress(groupTpmes, steps, nextStatuses)
      const existing = await pb.collection('crm_progress').getFullList<CrmProgress>({
        filter: `prestataire_id = "${user.prestataire_id}" && group_id = "${groupId}" && crm_id = "${crmId}"`,
      })
      const payload = {
        prestataire_id: user.prestataire_id,
        group_id: groupId,
        crm_id: crmId,
        total_cells: summary.total_cells,
        achieved_cells: summary.achieved_cells,
        percent: summary.percent,
        step_progress: summary.step_progress,
        saved_by: user.id,
      }
      if (existing[0]) {
        await pb.collection('crm_progress').update(existing[0].id, payload)
      } else {
        await pb.collection('crm_progress').create(payload)
      }

      await loadProgress(user.prestataire_id)
      setMessage(
        `Progrès enregistré · ${summary.achieved_cells}/${summary.total_cells} cases atteintes (${summary.percent}%).`,
      )
      setTab('en_cours')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement du progrès impossible')
    } finally {
      setSavingProgress(false)
    }
  }

  function continueCrm(item: CrmProgress) {
    setError('')
    setMessage('')
    setGroupId(item.group_id)
    setCrmId(item.crm_id)
    setPage(1)
    setTab('suivi')
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Suivi des étapes</h1>
          <p>Sélectionnez un groupe puis un CRM pour suivre les étapes des TPME du groupe.</p>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {message ? <div className="alert alert-success">{message}</div> : null}

      <div className="approval-switch" role="tablist" aria-label="Suivi CRM">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'suivi'}
          className={`approval-switch-btn ${tab === 'suivi' ? 'is-active' : ''}`}
          onClick={() => setTab('suivi')}
        >
          <span className="approval-switch-label">Suivi</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'en_cours'}
          className={`approval-switch-btn ${tab === 'en_cours' ? 'is-active' : ''}`}
          onClick={() => setTab('en_cours')}
        >
          <span className="approval-switch-label">CRM en cours</span>
          <span className="approval-switch-count">{progressList.length}</span>
        </button>
      </div>

      {tab === 'en_cours' ? (
        <div className="stack">
          {progressList.length === 0 ? (
            <div className="panel">
              <div className="muted">
                Aucun progrès enregistré. Utilisez « Enregistrer Progrès » dans l’onglet Suivi.
              </div>
            </div>
          ) : (
            progressList.map((item) => {
              const stepRows = normalizeStepProgress(item.step_progress)
              const overall = Math.min(100, Math.max(0, item.percent))
              return (
                <div key={item.id} className="panel crm-progress-card">
                  <div className="crm-progress-card-head">
                    <div>
                      <h2 className="crm-progress-title">
                        {item.expand?.crm_id?.name || 'CRM'}
                      </h2>
                      <p className="crm-progress-meta">
                        Groupe · {item.expand?.group_id?.name || '—'}
                        <span aria-hidden="true"> · </span>
                        Enregistré le {new Date(item.updated || item.created).toLocaleString('fr-FR')}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-accent"
                      onClick={() => continueCrm(item)}
                    >
                      Continue CRM
                    </button>
                  </div>

                  <div className="crm-progress-overall">
                    <div className="crm-progress-row-label">
                      <strong>Progression globale</strong>
                      <span>
                        {item.achieved_cells}/{item.total_cells} · {overall}%
                      </span>
                    </div>
                    <div className="progress-bar progress-bar-lg" aria-hidden="true">
                      <span style={{ width: `${overall}%` }} />
                    </div>
                  </div>

                  {stepRows.length > 0 ? (
                    <div className="crm-progress-steps">
                      <div className="crm-progress-steps-title">Progression par étape</div>
                      <ul className="crm-progress-step-list">
                        {stepRows.map((step) => (
                          <li key={step.step_id || `${step.order}-${step.step_name}`}>
                            <div className="crm-progress-step-row">
                              <div className="crm-progress-row-label">
                                <span className="crm-progress-step-name" title={step.step_name}>
                                  <span className="step-order">{step.order || '—'}</span>
                                  {step.step_name}
                                </span>
                                <span className="crm-progress-step-stats">
                                  {step.achieved}/{step.total} · {step.percent}%
                                </span>
                              </div>
                              <div className="progress-bar" aria-hidden="true">
                                <span style={{ width: `${step.percent}%` }} />
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="muted crm-progress-steps-empty">
                      Ré-enregistrez le progrès pour afficher le détail par étape.
                    </p>
                  )}
                </div>
              )
            })
          )}
        </div>
      ) : null}

      {tab === 'suivi' ? (
      <div className="panel stack">
        <div className="form-grid">
          <div className="field">
            <label>Groupe</label>
            <select
              value={groupId}
              onChange={(e) => {
                setGroupId(e.target.value)
                setPage(1)
                setError('')
              }}
            >
              <option value="">Sélectionner un groupe…</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>CRM</label>
            <select
              value={crmId}
              disabled={!groupId}
              onChange={(e) => {
                setCrmId(e.target.value)
                setPage(1)
                setError('')
              }}
            >
              <option value="">
                {!groupId ? 'Choisissez d’abord un groupe…' : 'Sélectionner un CRM…'}
              </option>
              {crms.map((crm) => (
                <option key={crm.id} value={crm.id}>
                  {crm.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!groupId ? (
          <div className="muted">Commencez par sélectionner un groupe.</div>
        ) : !crmId ? (
          <div className="muted">Sélectionnez ensuite un CRM approuvé.</div>
        ) : crms.length === 0 ? (
          <div className="alert alert-info">Aucun CRM approuvé. Soumettez un cycle de vie d’abord.</div>
        ) : null}

        {groupId && crmId ? (
          <>
            <div className="suivi-toolbar">
              <div className="table-caption" style={{ marginBottom: 0 }}>
                {groupTpmes.length} TPME · {steps.length} étape{steps.length > 1 ? 's' : ''}
                {matrixReady
                  ? ` · ${liveProgress.achieved_cells}/${liveProgress.total_cells} atteint${
                      liveProgress.achieved_cells > 1 ? 's' : ''
                    } (${liveProgress.percent}%)`
                  : ''}
              </div>
              <div className="suivi-toolbar-actions">
                <details
                  className="column-picker"
                  open={showColumnPicker}
                  onToggle={(e) => setShowColumnPicker((e.target as HTMLDetailsElement).open)}
                >
                  <summary>Colonnes TPME · {visibleColumns.length}</summary>
                  <div className="column-picker-panel">
                    <p className="muted">Choisissez les informations TPME à afficher dans le tableau.</p>
                    <div className="column-picker-grid">
                      {TPME_COLUMNS.map((column) => {
                        const checked = visibleColumns.includes(column.key)
                        return (
                          <label
                            key={column.key}
                            className={`column-picker-option${checked ? ' is-checked' : ''}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleColumn(column.key)}
                            />
                            <span>{column.label}</span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                </details>
                <button
                  type="button"
                  className="btn btn-accent"
                  disabled={!matrixReady || savingProgress}
                  onClick={() => saveProgress().catch(console.error)}
                >
                  {savingProgress ? 'Enregistrement…' : 'Enregistrer Progrès'}
                </button>
              </div>
            </div>

            {loading ? <div className="muted">Chargement…</div> : null}

            {!loading && members.length === 0 ? (
              <div className="alert alert-info">Ce groupe ne contient aucune entreprise.</div>
            ) : null}

            {!loading && members.length > 0 && groupTpmes.length === 0 ? (
              <div className="alert alert-info">
                Aucune TPME des listes ne correspond aux ICE de ce groupe.
              </div>
            ) : null}

            {!loading && steps.length === 0 ? (
              <div className="alert alert-info">Ce CRM n’a aucune étape.</div>
            ) : null}

            {matrixReady ? (
              <>
                <div className="table-pager" aria-label="Navigation du tableau">
                  <label className="table-pager-rows">
                    <span>Rows</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value) as (typeof PAGE_SIZE_OPTIONS)[number])
                        setPage(1)
                      }}
                      aria-label="Nombre de lignes par page"
                    >
                      {PAGE_SIZE_OPTIONS.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="table-pager-nav">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm table-pager-arrow"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                      aria-label="Page précédente"
                    >
                      ‹
                    </button>
                    <span className="table-pager-page">
                      Page {currentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm table-pager-arrow"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                      aria-label="Page suivante"
                    >
                      ›
                    </button>
                  </div>
                </div>

                <div className="matrix-wrap">
                  <table className="data matrix">
                    <thead>
                      <tr>
                        {selectedColumns.map((column, index) => {
                          const className =
                            [
                              index === 0 ? 'sticky-col' : '',
                              column.key === 'code' ? 'col-id' : '',
                            ]
                              .filter(Boolean)
                              .join(' ') || undefined

                          if (column.key === 'code' || column.key === 'nom_entreprise') {
                            return (
                              <CompactSortTh
                                key={column.key}
                                label={column.label}
                                sortKey={column.key}
                                sort={sort}
                                className={className}
                                onSort={(key) => {
                                  setSort((prev) => nextSort(prev, key))
                                  setPage(1)
                                }}
                              />
                            )
                          }

                          return (
                            <th key={column.key} className={className}>
                              {column.label}
                            </th>
                          )
                        })}
                        {steps.map((step) => (
                          <th key={step.id} title={step.description || step.name}>
                            <span className="step-order">{step.order}</span>
                            {step.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((tpme) => (
                        <tr key={tpme.id}>
                          {selectedColumns.map((column, index) => (
                            <td
                              key={column.key}
                              className={[
                                index === 0 ? 'sticky-col' : '',
                                column.key === 'code' ? 'col-id' : '',
                              ]
                                .filter(Boolean)
                                .join(' ') || undefined}
                            >
                              {column.key === 'nom_entreprise' ? (
                                <strong>{tpme.nom_entreprise}</strong>
                              ) : (
                                displayValue(tpme[column.key])
                              )}
                            </td>
                          ))}
                          {steps.map((step) => {
                            const key = `${tpme.id}:${step.id}`
                            const options = stepStatusOptions(step)
                            const fallback = defaultStepStatus(step)
                            const raw = statuses[key]
                            const value = raw && options.includes(raw) ? raw : fallback
                            if (options.length === 0) {
                              return (
                                <td key={step.id}>
                                  <span className="muted">Aucun statut</span>
                                </td>
                              )
                            }
                            return (
                              <td key={step.id}>
                                <select
                                  className={`status-select ${statusToneClass(value)}`}
                                  value={value}
                                  disabled={savingKey === key}
                                  onChange={(e) => setStatus(tpme.id, step.id, e.target.value)}
                                >
                                  {options.map((status) => (
                                    <option key={status} value={status}>
                                      {status}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}
          </>
        ) : null}
      </div>
      ) : null}
    </div>
  )
}
