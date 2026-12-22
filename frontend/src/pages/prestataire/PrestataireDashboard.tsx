import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ColumnChart, DonutChart, MeterList, SplitBar } from '@/components/DashboardCharts'
import { useAuth } from '@/context/AuthContext'
import { loadPrestataireView, type PrestataireView } from '@/lib/dashboardData'
import { pct } from '@/lib/dashboardStats'

const SESSION_BADGE = {
  saisie: { className: 'badge badge-approved', label: 'Présence saisie' },
  due: { className: 'badge badge-danger', label: 'À saisir' },
  planned: { className: 'badge badge-draft', label: 'Planifiée' },
} as const

export function PrestataireDashboard() {
  const { user } = useAuth()
  const [view, setView] = useState<PrestataireView | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user?.prestataire_id) return
    let cancelled = false
    loadPrestataireView(user.prestataire_id)
      .then((next) => {
        if (!cancelled) setView(next)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Impossible de charger le tableau de bord.')
      })
    return () => {
      cancelled = true
    }
  }, [user?.prestataire_id])

  if (!user?.prestataire_id) {
    return <div className="alert alert-error">Compte prestataire sans organisation rattachée.</div>
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Espace prestataire</h1>
          <p>Suivi du CRM, des TPME, de la formation et des livrables.</p>
        </div>
        <Link className="btn btn-accent" to="/prestataire/pmo/suivi">
          Ouvrir le suivi
        </Link>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {!view && !error ? <p className="muted">Chargement des indicateurs…</p> : null}

      {view ? (
        <>
          {view.alerts.map((alert) => (
            <div key={alert.text} className={`alert ${alert.tone === 'error' ? 'alert-error' : 'alert-info'}`}>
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
                  <h2>Suivi des étapes</h2>
                  <p>Répartition des cases TPME × étapes du CRM approuvé.</p>
                </div>
                <Link className="btn btn-ghost btn-sm" to="/prestataire/pmo/suivi">
                  Matrice
                </Link>
              </div>
              <DonutChart segments={view.stepSegments} center={view.stepCenter} caption="terminé" />
            </section>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Avancement par étape</h2>
                  <p>Part des TPME ayant terminé chaque étape.</p>
                </div>
              </div>
              {view.hasMatrix ? (
                <MeterList rows={view.stepRows} />
              ) : (
                <p className="muted">Un CRM approuvé et des TPME importées sont nécessaires pour ce suivi.</p>
              )}
            </section>
          </div>

          <div className="dash-grid-3">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Cycles CRM</h2>
                  <p>Du brouillon à l’approbation.</p>
                </div>
                <Link className="btn btn-ghost btn-sm" to="/prestataire/crm">
                  Liste
                </Link>
              </div>
              <SplitBar segments={view.crmSegments} />
            </section>
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Listes PMO</h2>
                  <p>Listes TPME selon leur statut.</p>
                </div>
                <Link className="btn btn-ghost btn-sm" to="/prestataire/pmo">
                  Listes
                </Link>
              </div>
              <SplitBar segments={view.listSegments} />
            </section>
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Livrables</h2>
                  <p>Soumissions et couverture des éléments.</p>
                </div>
                <Link className="btn btn-ghost btn-sm" to="/prestataire/prestation">
                  Livrables
                </Link>
              </div>
              <SplitBar segments={view.deliverableSegments} />
              <div className="meter-gap">
                <MeterList rows={view.deliverableRows} />
              </div>
            </section>
          </div>

          <div className="dash-grid">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Formation et présences</h2>
                  <p>Sessions planifiées sur les 8 dernières semaines.</p>
                </div>
                <Link className="btn btn-ghost btn-sm" to="/prestataire/reporting">
                  Présences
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
                  <h2>Prochaines sessions</h2>
                  <p>Aujourd’hui et les dates à venir.</p>
                </div>
                <Link className="btn btn-ghost btn-sm" to="/prestataire/formation/planning">
                  Planning
                </Link>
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

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>TPME à relancer</h2>
                <p>Les entreprises les moins avancées sur le cycle approuvé.</p>
              </div>
            </div>
            {!view.hasMatrix ? (
              <p className="muted">Le classement apparaîtra dès qu’un cycle CRM est approuvé et que des TPME sont importées.</p>
            ) : view.allDone ? (
              <div className="alert alert-success">Toutes les TPME ont terminé les étapes du CRM approuvé.</div>
            ) : (
              <MeterList
                rows={view.lagging.map((tpme) => ({
                  label: tpme.blocked ? `${tpme.name} · bloquée` : tpme.name,
                  value: tpme.done,
                  max: tpme.total,
                  detail: `${tpme.done}/${tpme.total} · ${pct(tpme.done, tpme.total)}%`,
                  color: tpme.blocked ? '#b42318' : '#c45c26',
                }))}
              />
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
