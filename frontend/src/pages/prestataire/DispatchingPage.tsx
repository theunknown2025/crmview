import { useEffect, useState } from 'react'
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { useAuth } from '@/context/AuthContext'
import { pb } from '@/lib/pocketbase'
import type { Dispatching, FormationGroup, Module } from '@/types'

function ModuleCard({ module, dragging }: { module: Module; dragging?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `module:${module.id}`,
    data: { module },
  })
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, opacity: isDragging ? 0.4 : 1 }
    : undefined

  return (
    <div
      ref={setNodeRef}
      className="module-card"
      style={{ ...style, cursor: dragging ? 'grabbing' : 'grab' }}
      {...listeners}
      {...attributes}
    >
      <strong>{module.name}</strong>
      <span>{module.description}</span>
    </div>
  )
}

function GroupLane({
  group,
  assigned,
  onRemove,
}: {
  group: FormationGroup
  assigned: Array<Dispatching & { module?: Module }>
  onRemove: (id: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `group:${group.id}`, data: { group } })
  return (
    <div ref={setNodeRef} className={`group-lane ${isOver ? 'over' : ''}`}>
      <strong>{group.name}</strong>
      <div className="muted" style={{ marginBottom: '0.5rem' }}>
        {assigned.length}/4 modules
      </div>
      {assigned.map((d) => (
        <div key={d.id} className="chip" style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
          <span>{d.module?.name ?? d.module_id}</span>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => onRemove(d.id)}>
            Retirer
          </button>
        </div>
      ))}
    </div>
  )
}

export function DispatchingPage() {
  const { user } = useAuth()
  const [groups, setGroups] = useState<FormationGroup[]>([])
  const [modules, setModules] = useState<Module[]>([])
  const [dispatchings, setDispatchings] = useState<Array<Dispatching & { module?: Module }>>([])
  const [activeModule, setActiveModule] = useState<Module | null>(null)
  const [error, setError] = useState('')
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  async function load() {
    if (!user?.prestataire_id) return
    const pid = user.prestataire_id
    const [g, m, d] = await Promise.all([
      pb.collection('formation_groups').getFullList<FormationGroup>({ filter: `prestataire_id = "${pid}"` }),
      pb.collection('modules').getFullList<Module>({ filter: `prestataire_id = "${pid}"` }),
      pb.collection('dispatchings').getFullList<Dispatching>({ expand: 'module_id,group_id' }),
    ])
    const filtered = d
      .filter((item) => g.some((group) => group.id === item.group_id))
      .map((item) => ({ ...item, module: item.expand?.module_id }))
    setGroups(g)
    setModules(m)
    setDispatchings(filtered)
  }

  useEffect(() => {
    load().catch(console.error)
  }, [user?.prestataire_id])

  function onDragStart(event: DragStartEvent) {
    const module = event.active.data.current?.module as Module | undefined
    setActiveModule(module ?? null)
  }

  async function onDragEnd(event: DragEndEvent) {
    setActiveModule(null)
    setError('')
    const module = event.active.data.current?.module as Module | undefined
    const group = event.over?.data.current?.group as FormationGroup | undefined
    if (!module || !group) return

    const current = dispatchings.filter((d) => d.group_id === group.id)
    if (current.length >= 4) {
      setError(`Maximum 4 modules pour le groupe « ${group.name} ».`)
      return
    }
    if (current.some((d) => d.module_id === module.id)) {
      setError('Ce module est déjà assigné à ce groupe.')
      return
    }

    await pb.collection('dispatchings').create({
      group_id: group.id,
      module_id: module.id,
      order: current.length + 1,
    })
    await load()
  }

  async function removeDispatch(id: string) {
    await pb.collection('dispatchings').delete(id)
    await load()
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Dispatching</h1>
          <p>Glissez les modules vers les groupes (maximum 4 par groupe).</p>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <div className="split-board panel">
          <div className="board-col">
            <h3>Groupes</h3>
            {groups.map((g) => (
              <GroupLane
                key={g.id}
                group={g}
                assigned={dispatchings.filter((d) => d.group_id === g.id)}
                onRemove={removeDispatch}
              />
            ))}
            {groups.length === 0 ? <div className="empty">Créez d’abord des groupes.</div> : null}
          </div>
          <div className="board-col">
            <h3>Modules</h3>
            {modules.map((m) => (
              <ModuleCard key={m.id} module={m} />
            ))}
            {modules.length === 0 ? <div className="empty">Créez d’abord des modules.</div> : null}
          </div>
        </div>
        <DragOverlay>{activeModule ? <ModuleCard module={activeModule} dragging /> : null}</DragOverlay>
      </DndContext>
    </div>
  )
}
