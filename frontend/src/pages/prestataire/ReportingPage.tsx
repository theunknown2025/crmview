import { useEffect, useMemo, useState } from 'react'
import { format, isToday, parseISO } from 'date-fns'
import { useAuth } from '@/context/AuthContext'
import { pb } from '@/lib/pocketbase'
import { createRecordWithProgress, pause } from '@/lib/upload'
import { FileDropzone } from '@/components/FileDropzone'
import type { Attendance, AttendanceProof, GroupMember, Planning } from '@/types'

export function ReportingPage() {
  const { user } = useAuth()
  const [plannings, setPlannings] = useState<Planning[]>([])
  const [selected, setSelected] = useState('')
  const [members, setMembers] = useState<GroupMember[]>([])
  const [attendance, setAttendance] = useState<Record<string, boolean>>({})
  const [proofs, setProofs] = useState<AttendanceProof[]>([])
  const [proofName, setProofName] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function loadPlannings() {
    if (!user?.prestataire_id) return
    const list = await pb.collection('plannings').getFullList<Planning>({
      filter: `prestataire_id = "${user.prestataire_id}"`,
      sort: '-date',
      expand: 'dispatching_id,dispatching_id.module_id,dispatching_id.group_id',
    })
    setPlannings(list)
    if (!selected && list[0]) setSelected(list[0].id)
  }

  useEffect(() => {
    loadPlannings().catch(console.error)
  }, [user?.prestataire_id])

  const current = useMemo(() => plannings.find((p) => p.id === selected), [plannings, selected])

  useEffect(() => {
    if (!current?.dispatching_id) return
    async function loadSession() {
      const groupId =
        typeof current!.expand?.dispatching_id === 'object'
          ? current!.expand.dispatching_id.group_id
          : null
      if (!groupId) return

      const [memberList, attList, proofList] = await Promise.all([
        pb.collection('group_members').getFullList<GroupMember>({ filter: `group_id = "${groupId}"` }),
        pb.collection('attendances').getFullList<Attendance>({ filter: `planning_id = "${current!.id}"` }),
        pb.collection('attendance_proofs').getFullList<AttendanceProof>({
          filter: `planning_id = "${current!.id}"`,
        }),
      ])
      setMembers(memberList)
      const map: Record<string, boolean> = {}
      for (const a of attList) map[a.member_id] = a.present
      setAttendance(map)
      setProofs(proofList)
    }
    loadSession().catch(console.error)
  }, [current?.id])

  const missingPresence =
    current &&
    isToday(parseISO(current.date)) &&
    members.length > 0 &&
    Object.keys(attendance).length === 0

  async function toggle(memberId: string, present: boolean) {
    if (!current || !user) return
    const existing = await pb.collection('attendances').getFullList<Attendance>({
      filter: `planning_id = "${current.id}" && member_id = "${memberId}"`,
    })
    if (existing[0]) {
      await pb.collection('attendances').update(existing[0].id, {
        present,
        marked_at: new Date().toISOString(),
        marked_by: user.id,
      })
    } else {
      await pb.collection('attendances').create({
        planning_id: current.id,
        member_id: memberId,
        present,
        marked_at: new Date().toISOString(),
        marked_by: user.id,
      })
    }
    setAttendance((prev) => ({ ...prev, [memberId]: present }))
  }

  async function uploadProof(file: File) {
    if (!current || !user || progress != null) return
    setError('')
    setMessage('')
    setProofName(file.name)
    setProgress(0)
    const form = new FormData()
    form.append('planning_id', current.id)
    form.append('uploaded_by', user.id)
    form.append('file', file)
    try {
      await createRecordWithProgress('attendance_proofs', form, setProgress)
      setProgress(100)
      await pause(450)
      setMessage('Liste de présence scannée téléversée.')
      const proofList = await pb.collection('attendance_proofs').getFullList<AttendanceProof>({
        filter: `planning_id = "${current.id}"`,
      })
      setProofs(proofList)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Le téléversement a échoué.')
      setProofName('')
    } finally {
      setProgress(null)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Reporting formation</h1>
          <p>Présences digitales, rappel du jour et preuve scannée.</p>
        </div>
      </div>

      {missingPresence ? (
        <div className="alert alert-error">
          <span className="reminder-flag">Rappel</span> Présence non saisie pour la session d’aujourd’hui.
        </div>
      ) : null}
      {message ? <div className="alert alert-success">{message}</div> : null}
      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="panel stack">
        <div className="field">
          <label>Session</label>
          <select value={selected} onChange={(e) => setSelected(e.target.value)}>
            {plannings.map((p) => {
              const moduleName = p.expand?.dispatching_id?.expand?.module_id?.name ?? 'Module'
              const groupName = p.expand?.dispatching_id?.expand?.group_id?.name ?? 'Groupe'
              return (
                <option key={p.id} value={p.id}>
                  {format(parseISO(p.date), 'dd/MM/yyyy')} — {moduleName} / {groupName}
                </option>
              )
            })}
          </select>
        </div>

        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Entreprise</th>
                <th>ICE</th>
                <th>Présent</th>
                <th>Absent</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>{m.nom_entreprise}</td>
                  <td>{m.ice}</td>
                  <td>
                    <input
                      type="radio"
                      name={`att-${m.id}`}
                      checked={attendance[m.id] === true}
                      onChange={() => toggle(m.id, true)}
                    />
                  </td>
                  <td>
                    <input
                      type="radio"
                      name={`att-${m.id}`}
                      checked={attendance[m.id] === false}
                      onChange={() => toggle(m.id, false)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="field">
          <label>Téléverser la liste de présence scannée</label>
          <FileDropzone
            accept="image/*,application/pdf,.pdf"
            fileName={proofName}
            progress={progress}
            title="Glissez-déposez la liste scannée"
            browseHint="ou cliquez pour parcourir · image ou PDF"
            hint="L’envoi démarre dès que le fichier est déposé."
            onFile={(file) => {
              uploadProof(file).catch(console.error)
            }}
          />
        </div>
        <div className="muted">{proofs.length} preuve(s) associée(s) à cette session.</div>
      </div>
    </div>
  )
}
