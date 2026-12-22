import {
  Fragment,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { useAuth } from '@/context/AuthContext'
import { pb } from '@/lib/pocketbase'
import { parseTpmeExcel, type ExcelTpmeRow } from '@/lib/excel'
import { pause } from '@/lib/upload'
import { ExcelDropzone } from '@/components/ExcelDropzone'
import type { Tpme, TpmeList } from '@/types'

function IconButton({
  label,
  tone,
  onClick,
  children,
}: {
  label: string
  tone?: 'success' | 'danger' | 'info'
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`icon-action ${tone ? `is-${tone}` : ''}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function IconPreview() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M2.062 12.348a1 1 0 0 1 0-.696C3.42 7.85 7.392 5 12 5c4.608 0 8.58 2.85 9.938 6.652a1 1 0 0 1 0 .696C20.58 16.15 16.608 19 12 19c-4.608 0-8.58-2.85-9.938-6.652Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function IconEdit() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12.5 6.5 17.5 11.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M4 20.25V16.1L15.586 4.514a2 2 0 0 1 2.828 0l1.072 1.072a2 2 0 0 1 0 2.828L7.9 20.25H4Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconTrash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 6.5h17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9.5 3.5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M6.5 6.5V19a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2V6.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M10 10.5v6M14 10.5v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function IconCheck() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m5 12.5 5 5L19 7.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconReject() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

type DraftRow = {
  key: string
  recordId?: string
  code: string
  ice: string
  nom_entreprise: string
  secteur: string
  forme_juridique: string
  province: string
  tribunal: string
  isNew: boolean
}

type ManualForm = Omit<DraftRow, 'key' | 'recordId' | 'isNew'>

const EMPTY_MANUAL: ManualForm = {
  code: '',
  ice: '',
  nom_entreprise: '',
  secteur: '',
  forme_juridique: '',
  province: '',
  tribunal: '',
}

function normalizeIce(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, '')
}

function rowFromExcel(row: ExcelTpmeRow): DraftRow {
  return {
    key: crypto.randomUUID(),
    code: row.code?.trim() ?? '',
    ice: row.ice.trim(),
    nom_entreprise: row.nom_entreprise.trim(),
    secteur: row.secteur?.trim() ?? '',
    forme_juridique: row.forme_juridique?.trim() ?? '',
    province: row.province?.trim() ?? '',
    tribunal: row.tribunal?.trim() ?? '',
    isNew: true,
  }
}

function rowFromRecord(item: Tpme): DraftRow {
  return {
    key: item.id,
    recordId: item.id,
    code: item.code ?? '',
    ice: item.ice,
    nom_entreprise: item.nom_entreprise,
    secteur: item.secteur ?? '',
    forme_juridique: item.forme_juridique ?? '',
    province: item.province ?? '',
    tribunal: item.tribunal ?? '',
    isNew: false,
  }
}

function payloadFromRow(row: DraftRow) {
  return {
    code: row.code.trim(),
    ice: row.ice.trim(),
    nom_entreprise: row.nom_entreprise.trim(),
    secteur: row.secteur.trim(),
    forme_juridique: row.forme_juridique.trim(),
    province: row.province.trim(),
    tribunal: row.tribunal.trim(),
  }
}

export function PmoListsPage() {
  const { user } = useAuth()
  const [lists, setLists] = useState<TpmeList[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [manualEnabled, setManualEnabled] = useState(false)
  const [manual, setManual] = useState<ManualForm>(EMPTY_MANUAL)
  const [rows, setRows] = useState<DraftRow[]>([])
  const [fileName, setFileName] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [previewRows, setPreviewRows] = useState<Record<string, Tpme[]>>({})
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const newCount = useMemo(() => rows.filter((row) => row.isNew).length, [rows])

  async function load() {
    if (!user?.prestataire_id) return
    const data = await pb.collection('tpme_lists').getFullList<TpmeList>({
      filter: `prestataire_id = "${user.prestataire_id}"`,
      sort: '-created',
    })
    setLists(data)

    if (data.length === 0) {
      setCounts({})
      return
    }
    const filter = data.map((item) => `list_id = "${item.id}"`).join(' || ')
    const tpmes = await pb.collection('tpmes').getFullList<Tpme>({ filter })
    const next: Record<string, number> = {}
    for (const item of data) next[item.id] = 0
    for (const tpme of tpmes) next[tpme.list_id] = (next[tpme.list_id] ?? 0) + 1
    setCounts(next)
  }

  useEffect(() => {
    load().catch(console.error)
  }, [user?.prestataire_id])

  function resetEditor() {
    setEditingId(null)
    setName('')
    setRows([])
    setFileName('')
    setManual(EMPTY_MANUAL)
    setManualEnabled(false)
    setError('')
  }

  function mergeRows(prev: DraftRow[], incoming: DraftRow[]) {
    const existingIce = new Set(prev.map((row) => normalizeIce(row.ice)).filter(Boolean))
    const existingCode = new Set(prev.map((row) => row.code.trim().toLowerCase()).filter(Boolean))
    const next = [...prev]
    let added = 0
    for (const row of incoming) {
      const iceKey = normalizeIce(row.ice)
      const codeKey = row.code.trim().toLowerCase()
      if (iceKey && existingIce.has(iceKey)) continue
      if (codeKey && existingCode.has(codeKey)) continue
      existingIce.add(iceKey)
      if (codeKey) existingCode.add(codeKey)
      next.push(row)
      added += 1
    }
    return { next, added }
  }

  async function onExcel(file: File) {
    setError('')
    setFileName(file.name)
    setProgress(0)
    try {
      const parsed = await parseTpmeExcel(file, setProgress)
      if (parsed.length === 0) {
        setError('Aucune ligne valide trouvée (Nom d’entreprise et ICE requis).')
        setFileName('')
        return
      }
      setRows((prev) => {
        const { next, added } = mergeRows(prev, parsed.map(rowFromExcel))
        if (added === 0) {
          setError('Toutes les lignes importées existent déjà dans la liste (doublons ignorés).')
        }
        return next
      })
      if (!name.trim()) setName(file.name.replace(/\.(xlsx|xls)$/i, ''))
      setProgress(100)
      await pause(450)
    } catch {
      setError('Fichier Excel invalide')
      setFileName('')
    } finally {
      setProgress(null)
    }
  }

  function addManual(e: FormEvent) {
    e.preventDefault()
    if (!manual.nom_entreprise.trim() || !manual.ice.trim()) {
      setError('Nom d’entreprise et ICE sont obligatoires.')
      return
    }
    const draft = rowFromExcel({
      ...manual,
      nom_entreprise: manual.nom_entreprise,
      ice: manual.ice,
    })
    const iceKey = normalizeIce(draft.ice)
    const codeKey = draft.code.trim().toLowerCase()
    if (rows.some((row) => normalizeIce(row.ice) === iceKey)) {
      setError('Cette ICE existe déjà dans la liste.')
      return
    }
    if (codeKey && rows.some((row) => row.code.trim().toLowerCase() === codeKey)) {
      setError('Cet ID existe déjà dans la liste.')
      return
    }
    setError('')
    setRows((prev) => [...prev, draft])
    setManual(EMPTY_MANUAL)
  }

  async function openEdit(list: TpmeList) {
    if (!user?.prestataire_id) return
    setError('')
    setEditingId(list.id)
    setName(list.name)
    setFileName('')
    setManualEnabled(false)
    const existing = await pb.collection('tpmes').getFullList<Tpme>({
      filter: `list_id = "${list.id}"`,
      sort: 'nom_entreprise',
    })
    setRows(existing.map(rowFromRecord))
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((row) => row.key !== key))
  }

  async function saveList() {
    if (!user?.prestataire_id || !name.trim() || rows.length === 0) {
      setError('Nom de liste et au moins une entreprise requis.')
      return
    }
    setBusy(true)
    setError('')
    try {
      let listId = editingId
      if (listId) {
        await pb.collection('tpme_lists').update(listId, {
          name: name.trim(),
          status: 'approved',
        })
        const existing = await pb.collection('tpmes').getFullList<Tpme>({
          filter: `list_id = "${listId}"`,
        })
        const keepIds = new Set(rows.filter((row) => row.recordId).map((row) => row.recordId!))
        for (const item of existing) {
          if (!keepIds.has(item.id)) await pb.collection('tpmes').delete(item.id)
        }
        for (const row of rows) {
          const payload = payloadFromRow(row)
          if (row.recordId) {
            await pb.collection('tpmes').update(row.recordId, payload)
          } else {
            await pb.collection('tpmes').create({
              list_id: listId,
              prestataire_id: user.prestataire_id,
              ...payload,
            })
          }
        }
      } else {
        const list = await pb.collection('tpme_lists').create({
          prestataire_id: user.prestataire_id,
          name: name.trim(),
          status: 'approved',
        })
        listId = list.id
        for (const row of rows) {
          await pb.collection('tpmes').create({
            list_id: listId,
            prestataire_id: user.prestataire_id,
            ...payloadFromRow(row),
          })
        }
      }
      resetEditor()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible')
    } finally {
      setBusy(false)
    }
  }

  async function openPreview(item: TpmeList) {
    if (previewId === item.id) {
      setPreviewId(null)
      return
    }
    setPendingDeleteId(null)
    setPreviewId(item.id)
    if (!previewRows[item.id]) {
      const tpmes = await pb.collection('tpmes').getFullList<Tpme>({
        filter: `list_id = "${item.id}"`,
        sort: 'nom_entreprise',
      })
      setPreviewRows((current) => ({ ...current, [item.id]: tpmes }))
    }
  }

  async function confirmRemoveList(item: TpmeList) {
    setDeletingId(item.id)
    setError('')
    try {
      // Deleting the list cascades to its entreprises (list_id.cascadeDelete).
      await pb.collection('tpme_lists').delete(item.id)
      setLists((current) => current.filter((row) => row.id !== item.id))
      setCounts((current) => {
        const next = { ...current }
        delete next[item.id]
        return next
      })
      setPreviewId((current) => (current === item.id ? null : current))
      setPreviewRows((current) => {
        const next = { ...current }
        delete next[item.id]
        return next
      })
      setPendingDeleteId(null)
      if (editingId === item.id) resetEditor()
      await load()
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
          ? err.message
          : 'Suppression de la liste impossible'
      setError(message || 'Suppression de la liste impossible')
      await load()
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Listes TPME (PMO)</h1>
          <p>Importez un Excel, prévisualisez, puis enregistrez ou mettez à jour une liste.</p>
        </div>
        {editingId ? (
          <button type="button" className="btn btn-ghost" onClick={resetEditor}>
            Nouvelle liste
          </button>
        ) : null}
      </div>

      <div className="panel stack">
        {error ? <div className="alert alert-error">{error}</div> : null}
        {editingId ? (
          <div className="alert alert-info">
            Modification de la liste. Les lignes existantes sont conservées ; les nouvelles apparaissent en
            vert et les doublons (même ICE ou ID) sont ignorés.
          </div>
        ) : null}

        <div className="field">
          <label>Nom de la liste</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Cohort 2026" />
        </div>

        <ExcelDropzone onFile={onExcel} fileName={fileName} progress={progress} />

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={manualEnabled}
            onChange={(e) => setManualEnabled(e.target.checked)}
          />
          <span>Saisie manuelle</span>
        </label>

        {manualEnabled ? (
          <form className="form-grid" onSubmit={addManual}>
            <div className="field">
              <label>ID</label>
              <input value={manual.code} onChange={(e) => setManual({ ...manual, code: e.target.value })} />
            </div>
            <div className="field">
              <label>ICE</label>
              <input
                required
                value={manual.ice}
                onChange={(e) => setManual({ ...manual, ice: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Nom d’entreprise</label>
              <input
                required
                value={manual.nom_entreprise}
                onChange={(e) => setManual({ ...manual, nom_entreprise: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Secteur</label>
              <input
                value={manual.secteur}
                onChange={(e) => setManual({ ...manual, secteur: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Forme juridique</label>
              <input
                value={manual.forme_juridique}
                onChange={(e) => setManual({ ...manual, forme_juridique: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Province</label>
              <input
                value={manual.province}
                onChange={(e) => setManual({ ...manual, province: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Tribunal</label>
              <input
                value={manual.tribunal}
                onChange={(e) => setManual({ ...manual, tribunal: e.target.value })}
              />
            </div>
            <div className="field" style={{ justifyContent: 'end' }}>
              <label>&nbsp;</label>
              <button className="btn btn-ghost" type="submit">
                Ajouter à l’aperçu
              </button>
            </div>
          </form>
        ) : null}

        <div className="table-wrap">
          <div className="table-caption">
            Aperçu · {rows.length} entreprise{rows.length > 1 ? 's' : ''}
            {newCount > 0 ? ` · ${newCount} nouvelle${newCount > 1 ? 's' : ''}` : ''}
            {rows.length > 0 ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows([])}>
                Vider l’aperçu
              </button>
            ) : null}
          </div>
          <table className="data">
            <thead>
              <tr>
                <th>ID</th>
                <th>ICE</th>
                <th>Nom d’entreprise</th>
                <th>Secteur</th>
                <th>Forme juridique</th>
                <th>Province</th>
                <th>Tribunal</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className={row.isNew ? 'row-new' : undefined}>
                  <td>{row.code || '—'}</td>
                  <td>{row.ice}</td>
                  <td>{row.nom_entreprise}</td>
                  <td>{row.secteur || '—'}</td>
                  <td>{row.forme_juridique || '—'}</td>
                  <td>{row.province || '—'}</td>
                  <td>{row.tribunal || '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => removeRow(row.key)}
                    >
                      Retirer
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty">
                    Déposez un Excel ou activez la saisie manuelle pour construire l’aperçu.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="actions">
          <button className="btn btn-accent" type="button" disabled={busy} onClick={saveList}>
            {editingId ? 'Mettre à jour la liste' : 'Enregistrer la liste'}
          </button>
        </div>
      </div>

      <div className="panel table-wrap">
        <div className="table-caption">Listes enregistrées</div>
        <table className="data">
          <thead>
            <tr>
              <th>Liste</th>
              <th>Entreprises</th>
              <th>Créée le</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {lists.map((item) => {
              const pendingDelete = pendingDeleteId === item.id
              const open = previewId === item.id
              const enterprises = previewRows[item.id] ?? []
              return (
                <Fragment key={item.id}>
                  <tr className={pendingDelete ? 'row-pending-delete' : undefined}>
                    <td>
                      <strong>{item.name}</strong>
                      {pendingDelete ? (
                        <div className="delete-confirm-msg">
                          Confirmer la suppression de cette liste et de toutes ses entreprises ?
                        </div>
                      ) : null}
                    </td>
                    <td>{counts[item.id] ?? 0}</td>
                    <td>{new Date(item.created).toLocaleDateString('fr-FR')}</td>
                    <td className="actions">
                      {pendingDelete ? (
                        <>
                          <IconButton
                            label="Confirmer la suppression"
                            tone="danger"
                            onClick={() => confirmRemoveList(item)}
                          >
                            <IconCheck />
                          </IconButton>
                          <IconButton label="Annuler" onClick={() => setPendingDeleteId(null)}>
                            <IconReject />
                          </IconButton>
                          {deletingId === item.id ? <span className="muted">Suppression…</span> : null}
                        </>
                      ) : (
                        <>
                          <IconButton label="Aperçu" tone="info" onClick={() => openPreview(item)}>
                            <IconPreview />
                          </IconButton>
                          <IconButton label="Modifier" onClick={() => openEdit(item)}>
                            <IconEdit />
                          </IconButton>
                          <IconButton
                            label="Supprimer la liste"
                            tone="danger"
                            onClick={() => {
                              setPreviewId(null)
                              setPendingDeleteId(item.id)
                            }}
                          >
                            <IconTrash />
                          </IconButton>
                        </>
                      )}
                    </td>
                  </tr>
                  {open && !pendingDelete ? (
                    <tr className="list-preview-row">
                      <td colSpan={4}>
                        <div className="table-wrap">
                          <div className="table-caption">
                            Aperçu · {enterprises.length} entreprise{enterprises.length > 1 ? 's' : ''}
                          </div>
                          <table className="data">
                            <thead>
                              <tr>
                                <th>ID</th>
                                <th>ICE</th>
                                <th>Nom d’entreprise</th>
                                <th>Secteur</th>
                                <th>Forme juridique</th>
                                <th>Province</th>
                                <th>Tribunal</th>
                              </tr>
                            </thead>
                            <tbody>
                              {enterprises.map((row) => (
                                <tr key={row.id}>
                                  <td>{row.code || '—'}</td>
                                  <td>{row.ice}</td>
                                  <td>{row.nom_entreprise}</td>
                                  <td>{row.secteur || '—'}</td>
                                  <td>{row.forme_juridique || '—'}</td>
                                  <td>{row.province || '—'}</td>
                                  <td>{row.tribunal || '—'}</td>
                                </tr>
                              ))}
                              {enterprises.length === 0 ? (
                                <tr>
                                  <td colSpan={7} className="empty">
                                    Aucune entreprise dans cette liste.
                                  </td>
                                </tr>
                              ) : null}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              )
            })}
            {lists.length === 0 ? (
              <tr>
                <td colSpan={4} className="empty">
                  Aucune liste pour le moment.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}
