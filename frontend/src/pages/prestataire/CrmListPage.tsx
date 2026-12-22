import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { pb } from '@/lib/pocketbase'
import { stepStatusOptions } from '@/lib/crmStatus'
import { StatusBadge } from '@/components/StatusBadge'
import type { CrmLifecycle, CrmStep, CrmSubstep } from '@/types'
import { Modal } from '@/components/Modal'

type CrmRow = CrmLifecycle & {
  stepCount: number
}

function formatDate(value?: string) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('fr-FR')
}

export function CrmListPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<CrmRow[]>([])
  const [edit, setEdit] = useState<CrmRow | null>(null)
  const [view, setView] = useState<{ item: CrmRow; steps: CrmStep[] } | null>(null)
  const [steps, setSteps] = useState<CrmStep[]>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)

  async function load() {
    if (!user?.prestataire_id) return
    setLoading(true)
    try {
      const list = await pb.collection('crm_lifecycles').getFullList<CrmLifecycle>({
        filter: `prestataire_id = "${user.prestataire_id}"`,
        sort: '-created',
      })

      if (list.length === 0) {
        setItems([])
        return
      }

      const lifecycleIds = list.map((item) => item.id)
      const stepFilter = lifecycleIds.map((id) => `lifecycle_id = "${id}"`).join(' || ')
      const stepList = await pb.collection('crm_steps').getFullList<CrmStep>({
        filter: stepFilter,
        sort: 'order',
      })

      const stepCountByLifecycle = new Map<string, number>()
      for (const step of stepList) {
        stepCountByLifecycle.set(step.lifecycle_id, (stepCountByLifecycle.get(step.lifecycle_id) ?? 0) + 1)
      }

      setItems(
        list.map((item) => ({
          ...item,
          stepCount: stepCountByLifecycle.get(item.id) ?? 0,
        })),
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load().catch(console.error)
  }, [user?.prestataire_id])

  async function openView(item: CrmRow) {
    const stepList = await pb.collection('crm_steps').getFullList<CrmStep>({
      filter: `lifecycle_id = "${item.id}"`,
      sort: 'order',
    })
    setView({ item, steps: stepList })
  }

  async function openEdit(item: CrmRow) {
    if (item.status === 'approved') return
    setEdit(item)
    setName(item.name)
    setDescription(item.description ?? '')
    const stepList = await pb.collection('crm_steps').getFullList<CrmStep>({
      filter: `lifecycle_id = "${item.id}"`,
      sort: 'order',
    })
    setSteps(stepList)
  }

  async function saveEdit() {
    if (!edit || edit.status === 'approved') return
    await pb.collection('crm_lifecycles').update(edit.id, {
      name,
      description: description.trim(),
    })
    setEdit(null)
    await load()
  }

  async function remove(item: CrmRow) {
    if (item.status === 'approved') return
    if (!confirm('Supprimer ce CRM ?')) return
    const stepList = await pb.collection('crm_steps').getFullList<CrmStep>({
      filter: `lifecycle_id = "${item.id}"`,
    })
    for (const step of stepList) {
      const subs = await pb.collection('crm_substeps').getFullList<CrmSubstep>({
        filter: `step_id = "${step.id}"`,
      })
      for (const sub of subs) await pb.collection('crm_substeps').delete(sub.id)
      await pb.collection('crm_steps').delete(step.id)
    }
    await pb.collection('crm_lifecycles').delete(item.id)
    await load()
  }

  async function submit(item: CrmRow) {
    if (item.status === 'approved') return
    await pb.collection('crm_lifecycles').update(item.id, { status: 'pending' })
    await load()
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Liste CRM</h1>
          <p>Consultez chaque cycle en tableau, puis modifiez ou soumettez s’il n’est pas approuvé.</p>
        </div>
        <Link className="btn btn-accent" to="/prestataire/crm/nouveau">
          Nouveau CRM
        </Link>
      </div>

      <div className="panel table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Description</th>
              <th>Étapes</th>
              <th>Statut</th>
              <th>Créé le</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const locked = item.status === 'approved'
              return (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.description || '—'}</td>
                  <td>{item.stepCount}</td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                  <td>{formatDate(item.created)}</td>
                  <td className="actions">
                    <button className="btn btn-ghost btn-sm" type="button" onClick={() => openView(item)}>
                      Voir
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      type="button"
                      disabled={locked}
                      onClick={() => openEdit(item)}
                    >
                      Modifier
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      type="button"
                      disabled={locked}
                      onClick={() => remove(item)}
                    >
                      Supprimer
                    </button>
                    {item.status === 'draft' || item.status === 'rejected' ? (
                      <button className="btn btn-sm" type="button" onClick={() => submit(item)}>
                        Soumettre
                      </button>
                    ) : null}
                    {locked ? <span className="muted">Verrouillé</span> : null}
                  </td>
                </tr>
              )
            })}
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty">
                  {loading ? 'Chargement…' : 'Aucun CRM pour le moment.'}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {view ? (
        <Modal title={`CRM · ${view.item.name}`} onClose={() => setView(null)}>
          <div className="stack">
            <div className="crm-meta">
              <span>
                Statut : <StatusBadge status={view.item.status} />
              </span>
              <span className="muted">Créé le {formatDate(view.item.created)}</span>
              <span className="muted">
                {view.item.stepCount} étape{view.item.stepCount > 1 ? 's' : ''}
              </span>
            </div>
            {view.item.description ? <p>{view.item.description}</p> : null}
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Étape</th>
                    <th>Statuts possibles</th>
                  </tr>
                </thead>
                <tbody>
                  {view.steps.map((step) => (
                    <tr key={step.id}>
                      <td>{step.order}</td>
                      <td>{step.name}</td>
                      <td>
                        <div className="status-option-list">
                          {stepStatusOptions(step).map((status) => (
                            <span className="status-option-chip is-static" key={status}>
                              {status}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {view.steps.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="empty">
                        Aucune étape définie pour ce CRM.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </Modal>
      ) : null}

      {edit ? (
        <Modal title="Modifier CRM" onClose={() => setEdit(null)}>
          <div className="stack">
            <div className="field">
              <label>Nom</label>
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label>Description</label>
              <input value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Étape</th>
                    <th>Statuts</th>
                  </tr>
                </thead>
                <tbody>
                  {steps.map((s) => (
                    <tr key={s.id}>
                      <td>{s.order}</td>
                      <td>{s.name}</td>
                      <td>{stepStatusOptions(s).join(', ')}</td>
                    </tr>
                  ))}
                  {steps.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="empty">
                        Aucune étape.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <button className="btn btn-accent" type="button" onClick={saveEdit}>
              Enregistrer
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  )
}
