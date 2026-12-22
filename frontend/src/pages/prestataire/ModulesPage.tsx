import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '@/context/AuthContext'
import { pb } from '@/lib/pocketbase'
import type { Module } from '@/types'

export function ModulesPage() {
  const { user } = useAuth()
  const [modules, setModules] = useState<Module[]>([])
  const [form, setForm] = useState({ name: '', description: '' })

  async function load() {
    if (!user?.prestataire_id) return
    const list = await pb.collection('modules').getFullList<Module>({
      filter: `prestataire_id = "${user.prestataire_id}"`,
      sort: '-created',
    })
    setModules(list)
  }

  useEffect(() => {
    load().catch(console.error)
  }, [user?.prestataire_id])

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    if (!user?.prestataire_id) return
    await pb.collection('modules').create({
      prestataire_id: user.prestataire_id,
      ...form,
    })
    setForm({ name: '', description: '' })
    await load()
  }

  async function remove(id: string) {
    if (!confirm('Supprimer ce module ?')) return
    await pb.collection('modules').delete(id)
    await load()
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Modules de formation</h1>
          <p>Créez les modules (nom et description) à dispatcher ensuite.</p>
        </div>
      </div>

      <form className="panel stack" onSubmit={onCreate}>
        <div className="form-grid">
          <div className="field">
            <label>Nom</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label>Description</label>
            <input
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </div>
        <button className="btn btn-accent" type="submit">
          Créer le module
        </button>
      </form>

      <div className="panel table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Description</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {modules.map((m) => (
              <tr key={m.id}>
                <td>{m.name}</td>
                <td>{m.description}</td>
                <td>
                  <button className="btn btn-danger btn-sm" type="button" onClick={() => remove(m.id)}>
                    Supprimer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
