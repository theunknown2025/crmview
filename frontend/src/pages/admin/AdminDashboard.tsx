import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ColumnChart, DonutChart, MeterList, SplitBar } from '@/components/DashboardCharts'
import { loadAdminView, type AdminView } from '@/lib/dashboardData'
import { pct } from '@/lib/dashboardStats'

export function AdminDashboard() {
  const [view, setView] = useState<AdminView | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    loadAdminView()
      .then((next) => {
        if (!cancelled) setView(next)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Impossible de charger le tableau de bord.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Tableau de bord Admin</h1>
          <p>Suivi global des prestataires, des validations et de l’avancement terrain.</p>
        </div>
        <Link className="btn btn-accent" to="/admin/approbations/crm">
          Voir les approbations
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
                  <h2>Avancement des étapes</h2>
                  <p>Toutes les cases TPME des CRM approuvés.</p>
                </div>
              </div>
              <DonutChart segments={view.stepSegments} center={view.stepCenter} caption="terminé" />
              {!view.hasMatrix ? (
                <p className="muted meter-gap">Aucun couple TPME / étape à mesurer pour le moment.</p>
              ) : null}
            </section>
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>File de validation</h2>
                  <p>Part encore en attente, sur l’ensemble des dossiers.</p>
                </div>
                <Link className="btn btn-ghost btn-sm" to="/admin/approbations/crm">
                  Traiter
                </Link>
              </div>
              <MeterList rows={view.queueRows} empty="Aucun dossier enregistré." />
              <div className="meter-gap">
                <h3 className="chart-subtitle">Prestataires</h3>
                <SplitBar segments={view.providerSegments} />
              </div>
            </section>
          </div>

          <div className="dash-grid-3">
            <section className="panel">
              <h2>Cycles CRM</h2>
              <p className="panel-note">Statut de tous les cycles de vie.</p>
              <SplitBar segments={view.crmSegments} />
            </section>
            <section className="panel">
              <h2>Listes PMO</h2>
              <p className="panel-note">Statut de toutes les listes TPME.</p>
              <SplitBar segments={view.listSegments} />
            </section>
            <section className="panel">
              <h2>Livrables</h2>
              <p className="panel-note">Soumissions reçues, tous prestataires.</p>
              <SplitBar segments={view.deliverableSegments} />
            </section>
          </div>

          <div className="dash-grid">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Sessions de formation</h2>
                  <p>Volume planifié sur les 8 dernières semaines.</p>
                </div>
              </div>
              <ColumnChart points={view.weeks} caption="Sessions planifiées par semaine" />
            </section>
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Couverture des présences</h2>
                  <p>Marques saisies et sessions échues.</p>
                </div>
              </div>
              <MeterList rows={view.presenceRows} />
            </section>
          </div>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Suivi par prestataire</h2>
                <p>Les plus en retard apparaissent en premier.</p>
              </div>
              <Link className="btn btn-ghost btn-sm" to="/admin/prestataires">
                Prestataires
              </Link>
            </div>
            {view.rows.length === 0 ? (
              <p className="muted">Aucun prestataire.</p>
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Prestataire</th>
                      <th>Statut</th>
                      <th>TPME</th>
                      <th>Étapes</th>
                      <th>Bloquées</th>
                      <th>CRM</th>
                      <th>Listes</th>
                      <th>Livrables</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.rows.map((row) => (
                      <tr key={row.id}>
                        <td>{row.name}</td>
                        <td>
                          <span className={row.active ? 'badge badge-approved' : 'badge badge-draft'}>
                            {row.active ? 'Actif' : 'Inactif'}
                          </span>
                        </td>
                        <td>{row.tpmes}</td>
                        <td>
                          <div className="table-meter">
                            <div
                              className="bar-track"
                              role="progressbar"
                              aria-valuenow={row.done}
                              aria-valuemin={0}
                              aria-valuemax={row.total}
                              aria-label={`Avancement ${row.name}`}
                            >
                              <div
                                className="bar-fill"
                                style={{
                                  width: `${row.total ? pct(row.done, row.total) : 0}%`,
                                  background: '#2f6b4f',
                                }}
                              />
                            </div>
                            <span>{row.total ? `${row.done}/${row.total}` : '—'}</span>
                          </div>
                        </td>
                        <td>{row.blocked || '—'}</td>
                        <td>{row.crmPending || '—'}</td>
                        <td>{row.listsPending || '—'}</td>
                        <td>{row.deliverables}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
