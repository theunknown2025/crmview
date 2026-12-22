import { useEffect, useState, type FormEvent } from 'react'
import { pb } from '@/lib/pocketbase'
import type { Prestataire } from '@/types'
import { Modal } from '@/components/Modal'

export function PrestatairesPage() {
  const [items, setItems] = useState<Prestataire[]>([])
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    nom: '',
    email: '',
    password: '',
    contactNom: '',
    contactPrenom: '',
  })

  async function load() {
    const list = await pb.collection('prestataires').getFullList<Prestataire>({
      sort: '-created',
    })
    setItems(list)
  }

  useEffect(() => {
    load().catch((err) => {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Chargement impossible')
    })
  }, [])

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const prestataire = await pb.collection('prestataires').create({
        nom: form.nom,
        email: form.email,
        status: 'active',
      })

      await pb.collection('users').create({
        email: form.email,
        emailVisibility: true,
        password: form.password,
        passwordConfirm: form.password,
        nom: form.contactNom,
        prenom: form.contactPrenom,
        role: 'prestataire',
        prestataire_id: prestataire.id,
        active: true,
      })

      await load()
      setForm({ nom: '', email: '', password: '', contactNom: '', contactPrenom: '' })
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible')
    }
  }

  async function toggleStatus(item: Prestataire) {
    await pb.collection('prestataires').update(item.id, {
      status: item.status === 'active' ? 'inactive' : 'active',
    })
    await load()
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Prestataires</h1>
          <p>Création des accès et suivi des organisations.</p>
        </div>
        <button type="button" className="btn btn-accent" onClick={() => setOpen(true)}>
          Nouveau prestataire
        </button>
      </div>

      {error && !open ? <div className="alert alert-error">{error}</div> : null}

      <div className="panel table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Email</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.nom}</td>
                <td>{item.email}</td>
                <td>{item.status === 'active' ? 'Actif' : 'Inactif'}</td>
                <td>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleStatus(item)}>
                    {item.status === 'active' ? 'Désactiver' : 'Activer'}
                  </button>
                </td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={4} className="empty">
                  Aucun prestataire pour le moment.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {open ? (
        <Modal title="Nouveau prestataire" onClose={() => setOpen(false)}>
          <form className="stack" onSubmit={onCreate}>
            {error ? <div className="alert alert-error">{error}</div> : null}
            <div className="form-grid">
              <div className="field">
                <label>Nom de l’organisation</label>
                <input
                  required
                  value={form.nom}
                  onChange={(e) => setForm({ ...form, nom: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Email de connexion</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Prénom contact</label>
                <input
                  required
                  value={form.contactPrenom}
                  onChange={(e) => setForm({ ...form, contactPrenom: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Nom contact</label>
                <input
                  required
                  value={form.contactNom}
                  onChange={(e) => setForm({ ...form, contactNom: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Mot de passe initial</label>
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
              Créer l’accès
            </button>
          </form>
        </Modal>
      ) : null}
    </div>
  )
}
