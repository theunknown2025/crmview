import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '@/context/AuthContext'
import { pb } from '@/lib/pocketbase'
import { createRecordWithProgress, pause } from '@/lib/upload'
import { FileDropzone } from '@/components/FileDropzone'
import { StatusBadge } from '@/components/StatusBadge'
import type { PrestationElement, PrestationSubmission } from '@/types'

export function PrestationPage() {
  const { user } = useAuth()
  const [elements, setElements] = useState<PrestationElement[]>([])
  const [subs, setSubs] = useState<PrestationSubmission[]>([])
  const [elementId, setElementId] = useState('')
  const [notes, setNotes] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function load() {
    if (!user?.prestataire_id) return
    const [els, submissions] = await Promise.all([
      pb.collection('prestation_elements').getFullList<PrestationElement>({
        filter: `prestataire_id = "${user.prestataire_id}" && active = true`,
      }),
      pb.collection('prestation_submissions').getFullList<PrestationSubmission>({
        filter: `prestataire_id = "${user.prestataire_id}"`,
        sort: '-created',
        expand: 'element_id',
      }),
    ])
    setElements(els)
    setSubs(submissions)
    if (!elementId && els[0]) setElementId(els[0].id)
  }

  useEffect(() => {
    load().catch(console.error)
  }, [user?.prestataire_id])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user?.prestataire_id || !elementId || submitting) return
    setError('')
    setMessage('')
    setSubmitting(true)
    const form = new FormData()
    form.append('prestataire_id', user.prestataire_id)
    form.append('element_id', elementId)
    form.append('notes', notes)
    form.append('status', 'submitted')
    if (file) form.append('file', file)
    try {
      if (file) {
        setProgress(0)
        await createRecordWithProgress('prestation_submissions', form, setProgress)
        setProgress(100)
        await pause(450)
      } else {
        await pb.collection('prestation_submissions').create(form)
      }
      setNotes('')
      setFile(null)
      setMessage('Livrable soumis — en attente de validation admin.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Le téléversement a échoué.')
    } finally {
      setProgress(null)
      setSubmitting(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Prestation / Livrables</h1>
          <p>Soumettez les livrables définis par l’admin et suivez leur validation.</p>
        </div>
      </div>

      {message ? <div className="alert alert-success">{message}</div> : null}
      {error ? <div className="alert alert-error">{error}</div> : null}

      <form className="panel stack" onSubmit={onSubmit}>
        <div className="field">
          <label>Élément de prestation</label>
          <select required value={elementId} onChange={(e) => setElementId(e.target.value)}>
            {elements.map((el) => (
              <option key={el.id} value={el.id}>
                {el.deliverable_label}
              </option>
            ))}
          </select>
        </div>
        {elements.find((e) => e.id === elementId)?.description ? (
          <div className="alert alert-info">{elements.find((e) => e.id === elementId)?.description}</div>
        ) : null}
        <div className="field">
          <label>Notes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <div className="field">
          <label>Fichier livrable</label>
          <FileDropzone
            fileName={file?.name}
            progress={progress}
            title="Glissez-déposez le fichier livrable"
            browseHint="ou cliquez pour parcourir"
            hint="Le fichier est envoyé au moment de la soumission."
            onFile={setFile}
          />
        </div>
        <button className="btn btn-accent" type="submit" disabled={submitting}>
          {submitting ? 'Envoi…' : 'Soumettre'}
        </button>
      </form>

      <div className="panel table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Livrable</th>
              <th>Notes</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {subs.map((s) => (
              <tr key={s.id}>
                <td>{s.expand?.element_id?.deliverable_label ?? s.element_id}</td>
                <td>{s.notes || '—'}</td>
                <td>
                  <StatusBadge status={s.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
