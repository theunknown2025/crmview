import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { pb } from '@/lib/pocketbase'
import { useAuth } from '@/context/AuthContext'
import { defaultStepStatus, statusToneClass, stepStatusOptions } from '@/lib/crmStatus'
import { StatusBadge } from '@/components/StatusBadge'
import type { CrmLifecycle, CrmStep, CrmSubstep, Prestataire, PrestationSubmission, TpmeStepStatus } from '@/types'

type ApprovalSection = 'crm' | 'deliverables'
type CrmTab = 'pending' | 'approved'

function sectionFromParam(value?: string): ApprovalSection | null {
  if (value === 'crm') return 'crm'
  if (value === 'livrables' || value === 'deliverables') return 'deliverables'
  return null
}

type CrmItem = CrmLifecycle & {
  expand?: {
    prestataire_id?: Prestataire
  }
}

type CrmPreview = {
  steps: CrmStep[]
  values: Record<string, string>
  loading?: boolean
}

const PREVIEW_ID = 'TPME-001'
const PREVIEW_TPME = 'Exemple TPME'

function IconCheck() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m5 12.5 5 5L19 7.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconReject() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function IconTrash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 6.5h17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9.5 3.5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M6.5 6.5V19a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2V6.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M10 10.5v6M14 10.5v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function IconChevron({ open }: { open?: boolean }) {
  return (
    <svg className={open ? 'is-open' : undefined} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m7 10 5 5 5-5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconButton({
  label,
  tone,
  onClick,
  children,
}: {
  label: string
  tone?: 'success' | 'danger'
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`icon-action ${tone ? `is-${tone}` : ''}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

export function ApprovalsPage() {
  const { user } = useAuth()
  const { section: sectionParam } = useParams<{ section?: string }>()
  const section = sectionFromParam(sectionParam)
  const [crmTab, setCrmTab] = useState<CrmTab>('pending')
  const [crmPending, setCrmPending] = useState<CrmItem[]>([])
  const [crmApproved, setCrmApproved] = useState<CrmItem[]>([])
  const [subs, setSubs] = useState<PrestationSubmission[]>([])
  const [openCrmId, setOpenCrmId] = useState<string | null>(null)
  const [previews, setPreviews] = useState<Record<string, CrmPreview>>({})
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setCrmTab('pending')
    setPendingDeleteId(null)
    setOpenCrmId(null)
    setError('')
  }, [section])

  async function load() {
    const [pending, approved, submissions] = await Promise.all([
      pb.collection('crm_lifecycles').getFullList<CrmItem>({
        filter: 'status = "pending"',
        sort: '-created',
        expand: 'prestataire_id',
      }),
      pb.collection('crm_lifecycles').getFullList<CrmItem>({
        filter: 'status = "approved"',
        sort: '-approved_at,-created',
        expand: 'prestataire_id',
      }),
      pb.collection('prestation_submissions').getFullList<PrestationSubmission>({
        filter: 'status = "submitted"',
        sort: '-created',
        expand: 'element_id,prestataire_id',
      }),
    ])
    setCrmPending(pending)
    setCrmApproved(approved)
    setSubs(submissions)
  }

  useEffect(() => {
    load().catch(console.error)
  }, [])

  async function ensureCrmPreview(item: CrmItem) {
    if (previews[item.id] && !previews[item.id].loading) return
    setPreviews((current) => ({
      ...current,
      [item.id]: {
        steps: current[item.id]?.steps ?? [],
        values: current[item.id]?.values ?? {},
        loading: true,
      },
    }))
    const steps = await pb.collection('crm_steps').getFullList<CrmStep>({
      filter: `lifecycle_id = "${item.id}"`,
      sort: 'order',
    })
    const values: Record<string, string> = {}
    for (const step of steps) values[step.id] = defaultStepStatus(step)
    setPreviews((current) => ({
      ...current,
      [item.id]: { steps, values, loading: false },
    }))
  }

  async function toggleCrmRow(item: CrmItem) {
    if (openCrmId === item.id) {
      setOpenCrmId(null)
      return
    }
    setPendingDeleteId(null)
    setOpenCrmId(item.id)
    await ensureCrmPreview(item)
  }

  async function decideCrm(id: string, status: 'approved' | 'rejected') {
    await pb.collection('crm_lifecycles').update(id, {
      status,
      approved_at: new Date().toISOString(),
      approved_by: user?.id,
    })
    if (openCrmId === id) setOpenCrmId(null)
    await load()
  }

  async function decideSubmission(id: string, status: 'approved' | 'rejected') {
    await pb.collection('prestation_submissions').update(id, {
      status,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user?.id,
    })
    await load()
  }

  async function confirmDeleteCrm(item: CrmItem) {
    setDeletingId(item.id)
    setError('')
    try {
      const steps = await pb.collection('crm_steps').getFullList<CrmStep>({
        filter: `lifecycle_id = "${item.id}"`,
      })
      if (steps.length > 0) {
        const stepIds = steps.map((step) => step.id)
        const statusFilter = stepIds.map((id) => `step_id = "${id}"`).join(' || ')
        const statuses = await pb.collection('tpme_step_status').getFullList<TpmeStepStatus>({
          filter: statusFilter,
        })
        for (const status of statuses) await pb.collection('tpme_step_status').delete(status.id)

        for (const step of steps) {
          const subs = await pb.collection('crm_substeps').getFullList<CrmSubstep>({
            filter: `step_id = "${step.id}"`,
          })
          for (const sub of subs) await pb.collection('crm_substeps').delete(sub.id)
          await pb.collection('crm_steps').delete(step.id)
        }
      }

      await pb.collection('crm_lifecycles').delete(item.id)
      setPendingDeleteId(null)
      if (openCrmId === item.id) setOpenCrmId(null)
      setPreviews((current) => {
        const next = { ...current }
        delete next[item.id]
        return next
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression du CRM impossible')
    } finally {
      setDeletingId(null)
    }
  }

  function renderCrmPreview(item: CrmItem) {
    const preview = previews[item.id]
    return (
      <div className="approval-item-body">
        <div className="crm-preview-header">
          <p className="crm-preview-description">
            {item.description?.trim() || 'Aucune description fournie.'}
          </p>
          <p className="field-hint">
            Aperçu du suivi : une ligne exemple. Le premier statut de chaque étape est présélectionné.
          </p>
        </div>

        {preview?.loading ? <div className="empty">Chargement de l’aperçu…</div> : null}

        {!preview?.loading && preview && preview.steps.length === 0 ? (
          <div className="alert alert-info">Aucune étape définie sur ce CRM.</div>
        ) : null}

        {!preview?.loading && preview && preview.steps.length > 0 ? (
          <div className="matrix-wrap crm-preview-wrap">
            <table className="data matrix">
              <thead>
                <tr>
                  <th className="sticky-col">ID</th>
                  <th>TPME</th>
                  {preview.steps.map((step) => (
                    <th key={step.id}>
                      <span className="step-order">{step.order}</span>
                      {step.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="sticky-col">
                    <strong>{PREVIEW_ID}</strong>
                  </td>
                  <td>{PREVIEW_TPME}</td>
                  {preview.steps.map((step) => {
                    const options = stepStatusOptions(step)
                    const value = preview.values[step.id] || defaultStepStatus(step)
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
                          onClick={(event) => event.stopPropagation()}
                          onChange={(e) =>
                            setPreviews((current) => ({
                              ...current,
                              [item.id]: {
                                ...current[item.id],
                                values: {
                                  ...current[item.id].values,
                                  [step.id]: e.target.value,
                                },
                              },
                            }))
                          }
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
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    )
  }

  function renderCrmList(items: CrmItem[], mode: 'pending' | 'approved') {
    if (items.length === 0) {
      return (
        <div className="empty">
          {mode === 'pending' ? 'Aucune demande CRM.' : 'Aucun CRM approuvé.'}
        </div>
      )
    }

    return (
      <div className="approval-list">
        {items.map((item) => {
          const open = openCrmId === item.id
          const pendingDelete = pendingDeleteId === item.id
          return (
            <div
              className={`approval-item ${open ? 'is-open' : ''} ${pendingDelete ? 'is-pending-delete' : ''}`}
              key={item.id}
            >
              <div
                className="approval-item-head"
                role="button"
                tabIndex={0}
                aria-expanded={open}
                onClick={() => toggleCrmRow(item)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    toggleCrmRow(item)
                  }
                }}
              >
                <span className="approval-chevron">
                  <IconChevron open={open} />
                </span>
                <div className="approval-item-main">
                  <strong>{item.name}</strong>
                  <span className="muted">
                    {item.expand?.prestataire_id?.nom ?? 'Prestataire inconnu'}
                    {item.approved_at
                      ? ` · approuvé le ${new Date(item.approved_at).toLocaleDateString('fr-FR')}`
                      : ''}
                  </span>
                  {pendingDelete ? (
                    <span className="delete-confirm-msg">
                      Confirmer la suppression de ce CRM, ses étapes et les suivis associés ?
                    </span>
                  ) : null}
                </div>
                <StatusBadge status={item.status} />
                <div className="approval-item-actions" onClick={(event) => event.stopPropagation()}>
                  {pendingDelete ? (
                    <>
                      <IconButton
                        label="Confirmer la suppression"
                        tone="danger"
                        onClick={() => confirmDeleteCrm(item)}
                      >
                        <IconCheck />
                      </IconButton>
                      <IconButton label="Annuler" onClick={() => setPendingDeleteId(null)}>
                        <IconReject />
                      </IconButton>
                      {deletingId === item.id ? <span className="muted">Suppression…</span> : null}
                    </>
                  ) : mode === 'pending' ? (
                    <>
                      <IconButton label="Approuver" tone="success" onClick={() => decideCrm(item.id, 'approved')}>
                        <IconCheck />
                      </IconButton>
                      <IconButton label="Rejeter" tone="danger" onClick={() => decideCrm(item.id, 'rejected')}>
                        <IconReject />
                      </IconButton>
                    </>
                  ) : (
                    <IconButton
                      label="Supprimer le CRM"
                      tone="danger"
                      onClick={() => {
                        setOpenCrmId(null)
                        setPendingDeleteId(item.id)
                      }}
                    >
                      <IconTrash />
                    </IconButton>
                  )}
                </div>
              </div>

              {open && !pendingDelete ? renderCrmPreview(item) : null}
            </div>
          )
        })}
      </div>
    )
  }

  if (!section) {
    return <Navigate to="/admin/approbations/crm" replace />
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{section === 'crm' ? 'Approbations · CRM' : 'Approbations · Livrables'}</h1>
          <p>
            {section === 'crm'
              ? 'Validez les cycles CRM et consultez les CRM approuvés.'
              : 'Approuvez ou rejetez les livrables soumis.'}
          </p>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      {section === 'crm' ? (
        <div className="stack">
          <div className="approval-switch" role="tablist" aria-label="Statut CRM">
            <button
              type="button"
              role="tab"
              aria-selected={crmTab === 'pending'}
              className={`approval-switch-btn ${crmTab === 'pending' ? 'is-active' : ''}`}
              onClick={() => {
                setCrmTab('pending')
                setPendingDeleteId(null)
                setOpenCrmId(null)
              }}
            >
              <span className="approval-switch-label">CRM à valider</span>
              <span className="approval-switch-count">{crmPending.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={crmTab === 'approved'}
              className={`approval-switch-btn ${crmTab === 'approved' ? 'is-active' : ''}`}
              onClick={() => {
                setCrmTab('approved')
                setPendingDeleteId(null)
                setOpenCrmId(null)
              }}
            >
              <span className="approval-switch-label">CRM Validée</span>
              <span className="approval-switch-count">{crmApproved.length}</span>
            </button>
          </div>

          <div className="panel">
            {crmTab === 'pending'
              ? renderCrmList(crmPending, 'pending')
              : renderCrmList(crmApproved, 'approved')}
          </div>
        </div>
      ) : (
        <div className="panel">
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Élément</th>
                  <th>Notes</th>
                  <th>Statut</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {subs.map((item) => (
                  <tr key={item.id}>
                    <td>{item.expand?.element_id?.deliverable_label ?? item.element_id}</td>
                    <td>{item.notes || '—'}</td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="actions">
                      <IconButton
                        label="Approuver"
                        tone="success"
                        onClick={() => decideSubmission(item.id, 'approved')}
                      >
                        <IconCheck />
                      </IconButton>
                      <IconButton
                        label="Rejeter"
                        tone="danger"
                        onClick={() => decideSubmission(item.id, 'rejected')}
                      >
                        <IconReject />
                      </IconButton>
                    </td>
                  </tr>
                ))}
                {subs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="empty">
                      Aucun livrable à valider.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
