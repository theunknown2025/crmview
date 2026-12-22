import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '@/context/AuthContext'
import { pb } from '@/lib/pocketbase'
import type { AppUser } from '@/types'

export function PersonnelPage() {
  const { user } = useAuth()
  const [trainers, setTrainers] = useState<AppUser[]>([])
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    nom: '',
    prenom: '',
    email: '',
    password: '',
  })

  async function load() {
    if (!user?.prestataire_id) return
    const list = await pb.collection('users').getFullList<AppUser>({
      filter: `role = "formateur" && prestataire_id = "${user.prestataire_id}"`,
      sort: 'nom',
    })
    setTrainers(list)
  }

  useEffect(() => {
    load().catch(console.error)
  }, [user?.prestataire_id])

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await pb.collection('users').create({
        email: form.email,
        emailVisibility: true,
        password: form.password,
        passwordConfirm: form.password,
        nom: form.nom,
        prenom: form.prenom,
        role: 'formateur',
        prestataire_id: user?.prestataire_id,
        active: true,
      })
      setForm({ nom: '', prenom: '', email: '', password: '' })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de créer le formateur')
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Personnel / Formateurs</h1>
          <p>Créez les accès formateurs (nom, prénom, email, mot de passe).</p>
        </div>
      </div>

      <div className="panel">
        <form className="stack" onSubmit={onCreate}>
          {error ? <div className="alert alert-error">{error}</div> : null}
          <div className="form-grid">
            <div className="field">
              <label>Prénom</label>
              <input required value={form.prenom} onChange={(e) => setForm({ ...form, prenom: e.target.value })} />
            </div>
            <div className="field">
              <label>Nom</label>
              <input required value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} />
            </div>
            <div className="field">
              <label>Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Mot de passe</label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
          </div>
          <button className="btn btn-accent" type="submit">
            Ajouter le formateur
          </button>
        </form>
      </div>

      <div className="panel table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Email</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {trainers.map((t) => (
              <tr key={t.id}>
                <td>
                  {t.prenom} {t.nom}
                </td>
                <td>{t.email}</td>
                <td>{t.active ? 'Actif' : 'Inactif'}</td>
              </tr>
            ))}
            {trainers.length === 0 ? (
              <tr>
                <td colSpan={3} className="empty">
                  Aucun formateur.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}
