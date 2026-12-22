import { useEffect, useMemo, useState } from 'react'
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns'
import { fr } from 'date-fns/locale'
import { useAuth } from '@/context/AuthContext'
import { pb } from '@/lib/pocketbase'
import type { Dispatching, Planning } from '@/types'

type CalendarView = 'week' | 'month'

const WEEKDAYS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim']

function dayKey(value: string) {
  return value.slice(0, 10)
}

function periodLabel(anchor: Date, view: CalendarView) {
  if (view === 'month') return format(anchor, 'MMMM yyyy', { locale: fr })
  const start = startOfWeek(anchor, { weekStartsOn: 1 })
  const end = endOfWeek(anchor, { weekStartsOn: 1 })
  if (start.getMonth() === end.getMonth()) {
    return `${format(start, 'd', { locale: fr })} – ${format(end, 'd MMMM yyyy', { locale: fr })}`
  }
  return `${format(start, 'd MMM', { locale: fr })} – ${format(end, 'd MMM yyyy', { locale: fr })}`
}

function DispatchChip({ item }: { item: Dispatching }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `dispatch:${item.id}`,
    data: { dispatching: item },
  })
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, opacity: isDragging ? 0.5 : 1 }
    : undefined
  const label = `${item.expand?.group_id?.name ?? 'Groupe'} — ${item.expand?.module_id?.name ?? 'Module'}`
  return (
    <div ref={setNodeRef} className="event-card" style={style} {...listeners} {...attributes}>
      {label}
    </div>
  )
}

function PlannedSession({ event, onDelete }: { event: Planning; onDelete: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `planning:${event.id}`,
    data: { planning: event },
  })
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 5 }
    : undefined
  const dispatching = event.expand?.dispatching_id
  const group = dispatching?.expand?.group_id?.name ?? 'Groupe'
  const moduleName = dispatching?.expand?.module_id?.name ?? 'Module'
  const description = dispatching?.expand?.module_id?.description
  const order = dispatching?.order
  const start = event.start_time?.slice(0, 5)
  const end = event.end_time?.slice(0, 5)

  return (
    <div ref={setNodeRef} className={`cal-event ${isDragging ? 'is-dragging' : ''}`} style={style}>
      <div className="cal-event-main" {...listeners} {...attributes}>
        <strong>{group}</strong>
        <span>
          {start}–{end}
        </span>
      </div>
      <button
        className="cal-event-delete"
        type="button"
        aria-label={`Retirer ${group} du planning`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => onDelete(event.id)}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M8 7l1 12h6l1-12"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <div className="cal-event-tip" role="tooltip">
        <dl>
          <dt>Groupe</dt>
          <dd>{group}</dd>
          <dt>Module</dt>
          <dd>{moduleName}</dd>
          {description ? (
            <>
              <dt>Description</dt>
              <dd>{description}</dd>
            </>
          ) : null}
          {order != null ? (
            <>
              <dt>Ordre</dt>
              <dd>{order}</dd>
            </>
          ) : null}
          <dt>Horaire</dt>
          <dd>
            {start} – {end}
          </dd>
          {event.location ? (
            <>
              <dt>Lieu</dt>
              <dd>{event.location}</dd>
            </>
          ) : null}
        </dl>
      </div>
    </div>
  )
}

function DayCell({
  day,
  events,
  outside,
  onDelete,
}: {
  day: Date
  events: Planning[]
  outside: boolean
  onDelete: (id: string) => void
}) {
  const id = format(day, 'yyyy-MM-dd')
  const { setNodeRef, isOver } = useDroppable({ id: `day:${id}`, data: { date: id } })
  const today = isToday(day)

  return (
    <div
      ref={setNodeRef}
      className={`cal-day ${today ? 'today' : ''} ${outside ? 'is-outside' : ''}`}
      style={isOver ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)' } : undefined}
    >
      <div className={`cal-day-num ${today ? 'is-today' : ''}`}>{format(day, 'd')}</div>
      {events.map((event) => (
        <PlannedSession key={event.id} event={event} onDelete={onDelete} />
      ))}
    </div>
  )
}

export function PlanningPage() {
  const { user } = useAuth()
  const [anchor, setAnchor] = useState(new Date())
  const [view, setView] = useState<CalendarView>('week')
  const [dispatchings, setDispatchings] = useState<Dispatching[]>([])
  const [plannings, setPlannings] = useState<Planning[]>([])
  const [error, setError] = useState('')
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const days = useMemo(() => {
    if (view === 'week') {
      return eachDayOfInterval({
        start: startOfWeek(anchor, { weekStartsOn: 1 }),
        end: endOfWeek(anchor, { weekStartsOn: 1 }),
      })
    }
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 }),
    })
  }, [anchor, view])

  async function load() {
    if (!user?.prestataire_id) return
    const [d, p] = await Promise.all([
      pb.collection('dispatchings').getFullList<Dispatching>({
        filter: `group_id.prestataire_id = "${user.prestataire_id}"`,
        expand: 'module_id,group_id',
      }),
      pb.collection('plannings').getFullList<Planning>({
        filter: `prestataire_id = "${user.prestataire_id}"`,
        expand: 'dispatching_id,dispatching_id.module_id,dispatching_id.group_id',
      }),
    ])
    setDispatchings(d)
    setPlannings(p)
  }

  useEffect(() => {
    load().catch(console.error)
  }, [user?.prestataire_id])

  async function onDragEnd(event: DragEndEvent) {
    const date = event.over?.data.current?.date as string | undefined
    if (!date || !user?.prestataire_id) return
    setError('')

    const planning = event.active.data.current?.planning as Planning | undefined
    if (planning) {
      if (dayKey(planning.date) === date) return
      setPlannings((current) =>
        current.map((item) => (item.id === planning.id ? { ...item, date } : item)),
      )
      try {
        await pb.collection('plannings').update(planning.id, { date })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Impossible de déplacer cette session.')
        await load()
      }
      return
    }

    const dispatching = event.active.data.current?.dispatching as Dispatching | undefined
    if (!dispatching) return
    try {
      await pb.collection('plannings').create({
        dispatching_id: dispatching.id,
        prestataire_id: user.prestataire_id,
        date,
        start_time: '09:00:00',
        end_time: '12:00:00',
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de planifier cette session.')
    }
  }

  async function removePlanning(id: string) {
    const previous = plannings
    setError('')
    setPlannings((current) => current.filter((item) => item.id !== id))
    try {
      await pb.collection('plannings').delete(id)
    } catch (err) {
      setPlannings(previous)
      setError(err instanceof Error ? err.message : 'Impossible de retirer cette session.')
    }
  }

  function shift(direction: -1 | 1) {
    setAnchor((current) => {
      if (view === 'month') return direction < 0 ? subMonths(current, 1) : addMonths(current, 1)
      return direction < 0 ? subWeeks(current, 1) : addWeeks(current, 1)
    })
  }

  const plannedIds = new Set(plannings.map((item) => item.dispatching_id))
  const available = dispatchings.filter((item) => !plannedIds.has(item.id))

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Planning</h1>
          <p>Glissez une carte sur un autre jour pour la déplacer. Survolez-la pour voir le dispatching.</p>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragEnd={onDragEnd}>
        <div className="panel" style={{ marginBottom: '1rem' }}>
          <h3 style={{ marginTop: 0 }}>Modules dispatchés à planifier</h3>
          <div className="actions">
            {available.map((item) => (
              <DispatchChip key={item.id} item={item} />
            ))}
            {available.length === 0 ? <span className="muted">Tout est planifié.</span> : null}
          </div>
        </div>

        <div className="panel">
          <div className="cal-toolbar">
            <div className="cal-switch" role="tablist" aria-label="Affichage du calendrier">
              <button
                type="button"
                className={view === 'week' ? 'active' : ''}
                onClick={() => setView('week')}
              >
                Semaine
              </button>
              <button
                type="button"
                className={view === 'month' ? 'active' : ''}
                onClick={() => setView('month')}
              >
                Mois
              </button>
            </div>
            <div className="cal-nav">
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => shift(-1)}>
                {view === 'month' ? 'Mois précédent' : 'Semaine précédente'}
              </button>
              <strong className="cal-title">{periodLabel(anchor, view)}</strong>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => shift(1)}>
                {view === 'month' ? 'Mois suivant' : 'Semaine suivante'}
              </button>
              <button className="btn btn-sm" type="button" onClick={() => setAnchor(new Date())}>
                Aujourd’hui
              </button>
            </div>
          </div>

          <div className="calendar-scroll">
            <div className={`calendar-board ${view}`}>
              <div className="calendar-grid cal-weekdays">
                {WEEKDAYS.map((label) => (
                  <div key={label} className="cal-weekday">
                    {label}
                  </div>
                ))}
              </div>
              <div className="calendar-grid">
                {days.map((day) => (
                  <DayCell
                    key={format(day, 'yyyy-MM-dd')}
                    day={day}
                    outside={view === 'month' && !isSameMonth(day, anchor)}
                    onDelete={(id) => {
                      removePlanning(id).catch(console.error)
                    }}
                    events={plannings
                      .filter((item) => dayKey(item.date) === format(day, 'yyyy-MM-dd'))
                      .sort((a, b) => a.start_time.localeCompare(b.start_time))}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </DndContext>
    </div>
  )
}
