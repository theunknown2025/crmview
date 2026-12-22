import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { pb } from '@/lib/pocketbase'
import type { Prestataire, PrestationElement } from '@/types'

type PageTab = 'nouveau' | 'liste'
type DraftRow = {
  key: string
  id?: string
  deliverable_label: string
  description: string
  deadline: string
}

type ElementItem = PrestationElement & {
  expand?: { prestataire_id?: Prestataire }
}

function emptyRow(): DraftRow {
  return {
    key: crypto.randomUUID(),
    deliverable_label: '',
    description: '',
    deadline: '',
  }
}

function toDateInput(value?: string) {
  if (!value) return ''
  return value.slice(0, 10)
}

function formatDeadline(value?: string) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('fr-FR')
}

function IconButton({
  label,
  tone,
  onClick,
  children,
}: {
  label: string
  tone?: 'success' | 'danger' | 'info'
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

function IconPlus() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function IconCalendar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect
        x="3.5"
        y="5.5"
        width="17"
        height="15"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path d="M8 3.5v4M16 3.5v4M3.5 10.5h17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

function IconGrip() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="5" r="1.55" />
      <circle cx="12" cy="12" r="1.55" />
      <circle cx="12" cy="19" r="1.55" />
    </svg>
  )
}

function SortablePrestationRow({
  row,
  index,
  onChange,
  onAdd,
  onRemove,
}: {
  row: DraftRow
  index: number
  onChange: (key: string, patch: Partial<DraftRow>) => void
  onAdd: () => void
  onRemove: (key: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.key,
  })

  return (
    <div
      ref={setNodeRef}
      className={`prestation-row${isDragging ? ' is-dragging' : ''}`}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
    >
      <button
        type="button"
        className="prestation-row-handle"
        aria-label={`Réordonner la ligne ${index + 1}`}
        title="Glisser pour réordonner"
        {...attributes}
        {...listeners}
      >
        <IconGrip />
      </button>
      <div className="prestation-row-index">{index + 1}</div>
      <div className="field">
        <label className="sr-only" htmlFor={`label-${row.key}`}>
          Libellé du livrable
        </label>
        <input
          id={`label-${row.key}`}
          required
          value={row.deliverable_label}
          onChange={(e) => onChange(row.key, { deliverable_label: e.target.value })}
          placeholder="Libellé du livrable"
        />
      </div>
      <div className="field">
        <label className="sr-only" htmlFor={`desc-${row.key}`}>
          Description
        </label>
        <input
          id={`desc-${row.key}`}
          required
          value={row.description}
          onChange={(e) => onChange(row.key, { description: e.target.value })}
          placeholder="Description"
        />
      </div>
      <div className="field prestation-date-field">
        <label className="sr-only" htmlFor={`deadline-${row.key}`}>
          Échéance
        </label>
        <div className="date-input">
          <span className="date-input-icon">
            <IconCalendar />
          </span>
          <input
            id={`deadline-${row.key}`}
            required
            type="date"
            value={row.deadline}
            onChange={(e) => onChange(row.key, { deadline: e.target.value })}
          />
        </div>
      </div>
      <div className="prestation-row-actions">
        <IconButton label="Ajouter une ligne" onClick={onAdd}>
          <IconPlus />
        </IconButton>
        <IconButton label="Supprimer la ligne" tone="danger" onClick={() => onRemove(row.key)}>
          <IconTrash />
        </IconButton>
      </div>
    </div>
  )
}

function IconEdit() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12.5 6.5 17.5 11.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M4 20.25V16.1L15.586 4.514a2 2 0 0 1 2.828 0l1.072 1.072a2 2 0 0 1 0 2.828L7.9 20.25H4Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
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
      <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function PrestationElementsPage() {
  const [tab, setTab] = useState<PageTab>('nouveau')
  const [prestataires, setPrestataires] = useState<Prestataire[]>([])
  const [items, setItems] = useState<ElementItem[]>([])
  const [prestataireId, setPrestataireId] = useState('')
  const [rows, setRows] = useState<DraftRow[]>([emptyRow()])
  const [editingIds, setEditingIds] = useState<string[]>([])
  const [openPrestataireId, setOpenPrestataireId] = useState<string | null>(null)
  const [openElementId, setOpenElementId] = useState<string | null>(null)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const isEditing = editingIds.length > 0
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const rowIds = useMemo(() => rows.map((row) => row.key), [rows])

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setRows((prev) => {
      const oldIndex = prev.findIndex((row) => row.key === active.id)
      const newIndex = prev.findIndex((row) => row.key === over.id)
      if (oldIndex < 0 || newIndex < 0) return prev
      return arrayMove(prev, oldIndex, newIndex)
    })
  }

  const grouped = useMemo(() => {
    const map = new Map<string, { prestataire: Prestataire | null; elements: ElementItem[] }>()
    for (const p of prestataires) {
      map.set(p.id, { prestataire: p, elements: [] })
    }
    for (const item of items) {
      const current = map.get(item.prestataire_id) ?? {
        prestataire: item.expand?.prestataire_id ?? null,
        elements: [],
      }
      current.elements.push(item)
      map.set(item.prestataire_id, current)
    }
    for (const entry of map.values()) {
      entry.elements.sort((a, b) => {
        const orderA = a.order ?? Number.MAX_SAFE_INTEGER
        const orderB = b.order ?? Number.MAX_SAFE_INTEGER
        if (orderA !== orderB) return orderA - orderB
        return (a.deadline || '').localeCompare(b.deadline || '')
      })
    }
    return Array.from(map.entries())
      .map(([id, value]) => ({ id, ...value }))
      .filter((entry) => entry.elements.length > 0)
      .sort((a, b) => (a.prestataire?.nom || '').localeCompare(b.prestataire?.nom || '', 'fr'))
  }, [items, prestataires])

  async function load() {
    try {
      const pList = await pb.collection('prestataires').getFullList<Prestataire>({ sort: 'nom' })
      setPrestataires(pList)
      setPrestataireId((current) => current || pList[0]?.id || '')

      const eList = await pb.collection('prestation_elements').getFullList<ElementItem>({
        sort: 'order,-created',
        expand: 'prestataire_id',
      })
      setItems(eList)
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Chargement impossible')
    }
  }

  useEffect(() => {
    load().catch(console.error)
  }, [])

  function resetComposer() {
    setRows([emptyRow()])
    setEditingIds([])
    setError('')
    setMessage('')
  }

  function updateRow(key: string, patch: Partial<DraftRow>) {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()])
  }

  function removeRow(key: string) {
    setRows((prev) => {
      if (prev.length <= 1) {
        return [emptyRow()]
      }
      return prev.filter((row) => row.key !== key)
    })
  }

  function startEditPrestataire(prestataireKey: string, elements: ElementItem[]) {
    setTab('nouveau')
    setPrestataireId(prestataireKey)
    setEditingIds(elements.map((item) => item.id))
    setRows(
      elements.map((item) => ({
        key: item.id,
        id: item.id,
        deliverable_label: item.deliverable_label,
        description: item.description,
        deadline: toDateInput(item.deadline),
      })),
    )
    setOpenPrestataireId(prestataireKey)
    setPendingDeleteId(null)
    setError('')
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function startEditElement(item: ElementItem) {
    startEditPrestataire(item.prestataire_id, [item])
  }

  async function onSave(e: FormEvent) {
    e.preventDefault()
    if (!prestataireId) {
      setError('Sélectionnez un prestataire.')
      return
    }
    const validRows = rows.filter(
      (row) => row.deliverable_label.trim() && row.description.trim() && row.deadline,
    )
    if (validRows.length === 0) {
      setError('Ajoutez au moins un élément avec libellé, description et échéance.')
      return
    }
    if (validRows.length !== rows.length) {
      setError('Chaque ligne doit avoir un libellé, une description et une échéance.')
      return
    }

    setBusy(true)
    setError('')
    setMessage('')
    try {
      const keptIds = new Set(validRows.map((row) => row.id).filter(Boolean) as string[])
      if (isEditing) {
        for (const id of editingIds) {
          if (!keptIds.has(id)) {
            const linked = await pb.collection('prestation_submissions').getFullList<{ id: string }>({
              filter: `element_id = "${id}"`,
            })
            for (const submission of linked) {
              await pb.collection('prestation_submissions').delete(submission.id)
            }
            await pb.collection('prestation_elements').delete(id)
          }
        }
      }

      for (let index = 0; index < validRows.length; index += 1) {
        const row = validRows[index]
        const payload = {
          prestataire_id: prestataireId,
          deliverable_label: row.deliverable_label.trim(),
          description: row.description.trim(),
          deadline: row.deadline,
          order: index + 1,
          active: true,
        }
        if (row.id) {
          await pb.collection('prestation_elements').update(row.id, payload)
        } else {
          await pb.collection('prestation_elements').create(payload)
        }
      }

      setMessage(
        isEditing
          ? 'Éléments de prestation mis à jour.'
          : `${validRows.length} élément${validRows.length > 1 ? 's' : ''} ajouté${validRows.length > 1 ? 's' : ''}.`,
      )
      resetComposer()
      setTab('liste')
      setOpenPrestataireId(prestataireId)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible')
    } finally {
      setBusy(false)
    }
  }

  async function confirmDeleteElement(item: ElementItem) {
    setDeletingId(item.id)
    setError('')
    try {
      const linked = await pb.collection('prestation_submissions').getFullList<{ id: string }>({
        filter: `element_id = "${item.id}"`,
      })
      for (const submission of linked) {
        await pb.collection('prestation_submissions').delete(submission.id)
      }
      await pb.collection('prestation_elements').delete(item.id)
      if (editingIds.includes(item.id)) {
        setRows((prev) => prev.filter((row) => row.id !== item.id))
        setEditingIds((prev) => prev.filter((id) => id !== item.id))
      }
      setPendingDeleteId(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Éléments de prestation</h1>
          <p>Construisez une timeline de livrables avec échéances, par prestataire.</p>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {message ? <div className="alert alert-success">{message}</div> : null}

      <div className="approval-switch" role="tablist" aria-label="Éléments de prestation">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'nouveau'}
          className={`approval-switch-btn ${tab === 'nouveau' ? 'is-active' : ''}`}
          onClick={() => setTab('nouveau')}
        >
          <span className="approval-switch-label">
            {isEditing ? 'Modifier les éléments' : 'Nouveaux éléments de prestation'}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'liste'}
          className={`approval-switch-btn ${tab === 'liste' ? 'is-active' : ''}`}
          onClick={() => {
            setTab('liste')
            setPendingDeleteId(null)
          }}
        >
          <span className="approval-switch-label">Liste de prestation</span>
          <span className="approval-switch-count">{items.length}</span>
        </button>
      </div>

      {tab === 'nouveau' ? (
        <form className="panel stack" onSubmit={onSave}>
          <div className="table-caption" style={{ marginBottom: 0 }}>
            {isEditing ? 'Modification des éléments' : 'Nouveaux éléments'}
            {isEditing ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetComposer}>
                Annuler
              </button>
            ) : null}
          </div>

          <div className="field prestation-prestataire-field">
            <label>Prestataire</label>
            <select
              required
              value={prestataireId}
              disabled={isEditing || prestataires.length === 0}
              onChange={(e) => setPrestataireId(e.target.value)}
            >
              {prestataires.length === 0 ? (
                <option value="">Aucun prestataire disponible</option>
              ) : (
                <>
                  <option value="">Sélectionner un prestataire…</option>
                  {prestataires.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom}
                      {p.status === 'inactive' ? ' (inactif)' : ''}
                    </option>
                  ))}
                </>
              )}
            </select>
            {prestataires.length === 0 ? (
              <p className="field-hint muted">Créez d’abord un prestataire dans Prestataires.</p>
            ) : null}
          </div>

          <div className="prestation-row-list" aria-label="Lignes d’éléments de prestation">
            <div className="prestation-row prestation-row-head" aria-hidden="true">
              <span></span>
              <span>#</span>
              <span>Libellé du livrable</span>
              <span>Description</span>
              <span>Échéance</span>
              <span>Actions</span>
            </div>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={rowIds} strategy={verticalListSortingStrategy}>
                {rows.map((row, index) => (
                  <SortablePrestationRow
                    key={row.key}
                    row={row}
                    index={index}
                    onChange={updateRow}
                    onAdd={addRow}
                    onRemove={removeRow}
                  />
                ))}
              </SortableContext>
            </DndContext>
          </div>

          <div className="prestation-timeline-actions">
            <button
              className="btn btn-accent"
              type="submit"
              disabled={busy || prestataires.length === 0}
            >
              {isEditing ? 'Enregistrer les modifications' : 'Enregistrer'}
            </button>
          </div>
        </form>
      ) : (
        <div className="approval-list">
          {grouped.map((group) => {
            const open = openPrestataireId === group.id
            const name = group.prestataire?.nom || 'Prestataire'
            return (
              <div className={`approval-item ${open ? 'is-open' : ''}`} key={group.id}>
                <div
                  className="approval-item-head"
                  role="button"
                  tabIndex={0}
                  aria-expanded={open}
                  onClick={() => {
                    setOpenPrestataireId(open ? null : group.id)
                    setOpenElementId(null)
                    setPendingDeleteId(null)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setOpenPrestataireId(open ? null : group.id)
                    }
                  }}
                >
                  <span className="approval-chevron">
                    <IconChevron open={open} />
                  </span>
                  <div className="approval-item-main">
                    <strong>{name}</strong>
                    <span className="muted">
                      {group.elements.length} élément{group.elements.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="approval-item-actions" onClick={(event) => event.stopPropagation()}>
                    <IconButton
                      label="Modifier la timeline"
                      onClick={() => startEditPrestataire(group.id, group.elements)}
                    >
                      <IconEdit />
                    </IconButton>
                  </div>
                </div>

                {open ? (
                  <div className="approval-item-body">
                    {group.elements.length === 0 ? (
                      <div className="empty">Aucun élément pour ce prestataire.</div>
                    ) : (
                      <div className="prestation-timeline is-compact">
                        {group.elements.map((item, index) => {
                          const elementOpen = openElementId === item.id
                          const pendingDelete = pendingDeleteId === item.id
                          return (
                            <div
                              className={`prestation-timeline-item ${pendingDelete ? 'is-pending-delete' : ''}`}
                              key={item.id}
                            >
                              <div className="prestation-timeline-rail" aria-hidden="true">
                                <span className="prestation-timeline-dot">{index + 1}</span>
                                {index < group.elements.length - 1 ? (
                                  <span className="prestation-timeline-line" />
                                ) : null}
                              </div>
                              <div
                                className={`approval-item ${elementOpen ? 'is-open' : ''} ${
                                  pendingDelete ? 'is-pending-delete' : ''
                                }`}
                              >
                                <div
                                  className="approval-item-head"
                                  role="button"
                                  tabIndex={0}
                                  aria-expanded={elementOpen}
                                  onClick={() => {
                                    if (pendingDelete) return
                                    setOpenElementId(elementOpen ? null : item.id)
                                  }}
                                  onKeyDown={(event) => {
                                    if (pendingDelete) return
                                    if (event.key === 'Enter' || event.key === ' ') {
                                      event.preventDefault()
                                      setOpenElementId(elementOpen ? null : item.id)
                                    }
                                  }}
                                >
                                  <span className="approval-chevron">
                                    <IconChevron open={elementOpen} />
                                  </span>
                                  <div className="approval-item-main">
                                    <strong>{item.deliverable_label}</strong>
                                    <span className="muted">Échéance · {formatDeadline(item.deadline)}</span>
                                    {pendingDelete ? (
                                      <span className="delete-confirm-msg">
                                        Confirmer la suppression de cet élément et des soumissions liées ?
                                      </span>
                                    ) : null}
                                  </div>
                                  <div
                                    className="approval-item-actions"
                                    onClick={(event) => event.stopPropagation()}
                                  >
                                    {pendingDelete ? (
                                      <>
                                        <IconButton
                                          label="Confirmer la suppression"
                                          tone="danger"
                                          onClick={() => confirmDeleteElement(item)}
                                        >
                                          <IconCheck />
                                        </IconButton>
                                        <IconButton
                                          label="Annuler"
                                          onClick={() => setPendingDeleteId(null)}
                                        >
                                          <IconReject />
                                        </IconButton>
                                        {deletingId === item.id ? (
                                          <span className="muted">Suppression…</span>
                                        ) : null}
                                      </>
                                    ) : (
                                      <>
                                        <IconButton
                                          label="Modifier"
                                          onClick={() => startEditElement(item)}
                                        >
                                          <IconEdit />
                                        </IconButton>
                                        <IconButton
                                          label="Supprimer"
                                          tone="danger"
                                          onClick={() => {
                                            setOpenElementId(null)
                                            setPendingDeleteId(item.id)
                                          }}
                                        >
                                          <IconTrash />
                                        </IconButton>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {elementOpen && !pendingDelete ? (
                                  <div className="approval-item-body">
                                    <div className="prestation-preview">
                                      <div>
                                        <span className="muted">Livrable</span>
                                        <strong>{item.deliverable_label}</strong>
                                      </div>
                                      <div>
                                        <span className="muted">Échéance</span>
                                        <strong>{formatDeadline(item.deadline)}</strong>
                                      </div>
                                      <div className="prestation-preview-desc">
                                        <span className="muted">Description</span>
                                        <p>{item.description}</p>
                                      </div>
                                    </div>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )
          })}
          {grouped.length === 0 ? <div className="empty">Aucun élément de prestation.</div> : null}
        </div>
      )}
    </div>
  )
}
