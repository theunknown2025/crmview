import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ColumnChart, MeterList } from '@/components/DashboardCharts'
import { useAuth } from '@/context/AuthContext'
import { loadFormateurView, type FormateurView } from '@/lib/dashboardData'
import { ReportingPage } from '@/pages/prestataire/ReportingPage'
import { PlanningPage } from '@/pages/prestataire/PlanningPage'

const SESSION_BADGE = {
  saisie: { className: 'badge badge-approved', label: 'Présence saisie' },
  due: { className: 'badge badge-danger', label: 'À saisir' },
  planned: { className: 'badge badge-draft', label: 'Planifiée' },
} as const

export function FormateurHome() {
  const { user } = useAuth()
  const [view, setView] = useState<FormateurView | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user?.prestataire_id) return
    let cancelled = false
    loadFormateurView(user.prestataire_id)
      .then((next) => {
        if (!cancelled) setView(next)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Impossible de charger le suivi.')
      })
    return () => {
      cancelled = true
    }
  }, [user?.prestataire_id])

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Espace formateur</h1>
          <p>Présences du jour, taux de participation et prochaines sessions.</p>
        </div>
        <Link className="btn btn-accent" to="/formateur/presences">
          Saisir les présences
        </Link>
      </div>

      {!user?.prestataire_id ? (
        <div className="alert alert-info">Compte sans prestataire rattaché. Le planning reste accessible dans le menu.</div>
      ) : null}
      {error ? <div className="alert alert-error">{error}</div> : null}
      {user?.prestataire_id && !view && !error ? <p className="muted">Chargement des indicateurs…</p> : null}

      {view ? (
        <>
          {view.alerts.map((alert) => (
            <div key={alert.text} className="alert alert-error">
              {alert.text}
            </div>
          ))}
          <div className="grid-stats">
            {view.tiles.map((tile) => (
              <div key={tile.label} className={`stat-card${tile.tone ? ` tone-${tile.tone}` : ''}`}>
                <span>{tile.label}</span>
                <strong>{tile.value}</strong>
                <em>{tile.hint}</em>
              </div>
            ))}
          </div>
          <div className="dash-grid">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Sessions planifiées</h2>
                  <p>Volume sur les 8 dernières semaines.</p>
                </div>
                <Link className="btn btn-ghost btn-sm" to="/formateur/planning">
                  Planning
                </Link>
              </div>
              <ColumnChart points={view.weeks} caption="Sessions planifiées par semaine" />
              <div className="meter-gap">
                <MeterList rows={view.presenceRows} />
              </div>
            </section>
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>À suivre</h2>
                  <p>Sessions du jour et dates à venir.</p>
                </div>
              </div>
              {view.upcoming.length === 0 ? (
                <p className="muted">Aucune session à venir.</p>
              ) : (
                <ul className="mini-list">
                  {view.upcoming.map((session) => {
                    const badge = SESSION_BADGE[session.state]
                    return (
                      <li key={session.id}>
                        <div>
                          <strong>{session.title}</strong>
                          <span>{session.when}</span>
                        </div>
                        <span className={badge.className}>{badge.label}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  )
}

export function FormateurPlanning() {
  return <PlanningPage />
}

export function FormateurPresences() {
  return <ReportingPage />
}
