import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import * as XLSX from 'xlsx'
import { ExcelDropzone } from '@/components/ExcelDropzone'
import { Modal } from '@/components/Modal'
import { useAuth } from '@/context/AuthContext'
import {
  extractIceList,
  normalizeIceValue,
  parseExcelSheetPreview,
  parsePastedIceList,
} from '@/lib/excel'
import { verifyIceList, type IceVerifyResult } from '@/lib/iceVerify'
import {
  createVerifiedIceList,
  deleteVerifiedIceList,
  getVerifiedIceRows,
  listVerifiedIceLists,
  parseExcelColumns,
  parseExcelData,
  resultToRowInput,
  updateVerifiedIceList,
  upsertVerifiedIceRows,
} from '@/lib/verifiedIce'
import type { InscriptionStatus, VerifiedIceList, VerifiedIceRow } from '@/types'

type PageTab = 'verify' | 'saved'
type VerifyStep = 1 | 2 | 3
type RowResult = {
  ice: string
  raw: string
  rowIndex: number
  status: 'pending' | 'loading' | 'done' | 'error'
  result?: IceVerifyResult
  message?: string
}

const SOURCE_LABELS: Record<string, string> = {
  'welipro.com': 'maroc.welipro.com',
  'icemaroc.com': 'icemaroc.com',
  'managepro.ma': 'managepro.ma',
}

const ALL = '__all__'
const NOT_FOUND = '__not_found__'
const NOT_FOUND_LABEL = 'Non trouvé'
const MANUAL_ICE_COLUMN = 'ICE'
const PASTE_SOURCE_NAME = 'ICE collés'

type ResultColumnKey =
  | 'ice'
  | 'nom'
  | 'status'
  | 'province'
  | 'tribunal'
  | 'activite'
  | 'forme'
  | 'source'
  | 'inscription'

type ExportDbColumnKey = ResultColumnKey | 'resultat'
type ExportSource = 'verify' | 'saved'

const RESULT_COLUMNS: { key: ResultColumnKey; label: string; steps: VerifyStep[] }[] = [
  { key: 'ice', label: 'ICE', steps: [1, 2, 3] },
  { key: 'nom', label: 'Nom', steps: [1, 2, 3] },
  { key: 'status', label: 'Status', steps: [1, 2, 3] },
  { key: 'province', label: 'Province', steps: [1, 2, 3] },
  { key: 'tribunal', label: 'Tribunal', steps: [1, 2, 3] },
  { key: 'activite', label: 'Activité', steps: [1, 2, 3] },
  { key: 'forme', label: 'Forme Juridique', steps: [1, 2, 3] },
  { key: 'source', label: 'Source de validation', steps: [1, 2, 3] },
  { key: 'inscription', label: 'Status Inscription', steps: [3] },
]

const DEFAULT_RESULT_COLUMNS: ResultColumnKey[] = RESULT_COLUMNS.map((column) => column.key)

function ExcelDocIcon() {
  return (
    <svg className="verificateur-excel-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 3.75h6.1L18.25 8.9v11.35H7A1.25 1.25 0 0 1 5.75 19V5A1.25 1.25 0 0 1 7 3.75Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M13.05 3.9v4.85h4.95" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9 12.2h6.2M9 15.4h6.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

const INSCRIPTION_OPTIONS: {
  value: InscriptionStatus
  label: string
  tone: 'is-success' | 'is-danger' | 'is-info'
}[] = [
  { value: 'valide', label: 'Valider', tone: 'is-success' },
  { value: 'rejete', label: 'Rejeter', tone: 'is-danger' },
  { value: 'reserve', label: 'Réserver', tone: 'is-info' },
]

function IconValider() {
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

function IconRejeter() {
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

function IconReserver() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 8v4.2l2.6 1.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function InscriptionIcon({ value }: { value: InscriptionStatus }) {
  if (value === 'valide') return <IconValider />
  if (value === 'rejete') return <IconRejeter />
  return <IconReserver />
}

function sourceLabel(source: string) {
  return SOURCE_LABELS[source] || source || '—'
}

function inscriptionLabel(value?: string) {
  if (value === 'valide') return 'Validé'
  if (value === 'rejete') return 'Rejeté'
  if (value === 'reserve') return 'Réservé'
  return 'En attente'
}

function inscriptionBadgeClass(value?: string) {
  if (value === 'valide') return 'badge-approved'
  if (value === 'rejete') return 'badge-rejected'
  if (value === 'reserve') return 'badge-pending'
  return 'badge-draft'
}

function statusBadgeClass(status: string) {
  const normalized = status
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (normalized.includes('activite') || normalized.includes('active')) return 'badge-approved'
  if (normalized.includes('radi') || normalized.includes('cessation') || normalized.includes('liquid')) {
    return 'badge-rejected'
  }
  if (!status) return 'badge-draft'
  return 'badge-pending'
}

function uniqueSorted(values: string[]) {
  return [...new Set(values.map((v) => v.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'fr', { sensitivity: 'base' }),
  )
}

function truncateActivite(value: string, max = 150) {
  const text = value.trim()
  if (!text) return '—'
  if (text.length <= max) return text
  return `${text.slice(0, max)}...`
}

function isNotFoundResult(row: ReturnType<typeof displayRow>) {
  if (!row.done || row.found) return false
  return (row.message || NOT_FOUND_LABEL) === NOT_FOUND_LABEL
}

function savedExcelColumnsFor(list: VerifiedIceList | null | undefined, items: VerifiedIceRow[]) {
  const fromList = parseExcelColumns(list?.excel_columns)
  if (fromList.length > 0) return fromList
  const keys: string[] = []
  for (const row of items) {
    for (const key of Object.keys(parseExcelData(row.excel_data))) {
      if (!keys.includes(key)) keys.push(key)
    }
  }
  return keys
}

function displayRow(row: RowResult) {
  return {
    rowIndex: row.rowIndex,
    ice: row.ice || row.raw || '',
    nom: row.result?.company.nom || '',
    status: row.result?.company.status || '',
    province: row.result?.company.province || '',
    tribunal: row.result?.company.tribunal || '',
    activite: row.result?.company.activite || '',
    forme: row.result?.company.forme_juridique || '',
    source: row.result?.found ? sourceLabel(row.result.source) : '',
    sourceKey: row.result?.found ? row.result.source || '' : '',
    found: Boolean(row.result?.found),
    message: row.message || '',
    pending: row.status === 'pending' || row.status === 'loading',
    done: row.status === 'done' || row.status === 'error',
  }
}

export function VerificateurPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<PageTab>('verify')
  const [step, setStep] = useState<VerifyStep>(1)

  const [fileName, setFileName] = useState('')
  const [inputSource, setInputSource] = useState<'excel' | 'paste' | ''>('')
  const [pasteText, setPasteText] = useState('')
  const [readProgress, setReadProgress] = useState<number | null>(null)
  const [columns, setColumns] = useState<string[]>([])
  const [rows, setRows] = useState<Record<string, string>[]>([])
  const [iceColumn, setIceColumn] = useState('')
  const [results, setResults] = useState<RowResult[]>([])
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [inscriptions, setInscriptions] = useState<Record<string, InscriptionStatus>>({})

  const [filterTribunal, setFilterTribunal] = useState(ALL)
  const [filterStatus, setFilterStatus] = useState(ALL)
  const [filterSource, setFilterSource] = useState(ALL)
  const [filterForme, setFilterForme] = useState(ALL)
  const [filterInscription, setFilterInscription] = useState(ALL)

  const [saveOpen, setSaveOpen] = useState(false)
  const [saveMode, setSaveMode] = useState<'create' | 'append'>('create')
  const [saveName, setSaveName] = useState('')
  const [saveDescription, setSaveDescription] = useState('')
  const [saveTargetId, setSaveTargetId] = useState('')
  const [saving, setSaving] = useState(false)

  const [lists, setLists] = useState<VerifiedIceList[]>([])
  const [listsLoading, setListsLoading] = useState(false)
  const [previewListId, setPreviewListId] = useState('')
  const [selectedListId, setSelectedListId] = useState<string | null>(null)
  const [savedRows, setSavedRows] = useState<VerifiedIceRow[]>([])
  const [savedLoading, setSavedLoading] = useState(false)
  const [savedFilterTribunal, setSavedFilterTribunal] = useState(ALL)
  const [savedFilterStatus, setSavedFilterStatus] = useState(ALL)
  const [savedFilterSource, setSavedFilterSource] = useState(ALL)
  const [savedFilterForme, setSavedFilterForme] = useState(ALL)
  const [savedFilterInscription, setSavedFilterInscription] = useState(ALL)
  const [selectedValidateIces, setSelectedValidateIces] = useState<string[]>([])
  const [visibleExcelColumns, setVisibleExcelColumns] = useState<string[]>([])
  const [visibleResultColumns, setVisibleResultColumns] = useState<ResultColumnKey[]>(DEFAULT_RESULT_COLUMNS)
  const [visibleSavedExcelColumns, setVisibleSavedExcelColumns] = useState<string[]>([])
  const [visibleSavedResultColumns, setVisibleSavedResultColumns] = useState<ResultColumnKey[]>(DEFAULT_RESULT_COLUMNS)
  const [openColumnPicker, setOpenColumnPicker] = useState<string | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportSource, setExportSource] = useState<ExportSource>('verify')
  const [exportExcelColumns, setExportExcelColumns] = useState<string[]>([])
  const [exportDbColumns, setExportDbColumns] = useState<ExportDbColumnKey[]>([])
  const validateSelectAllRef = useRef<HTMLInputElement | null>(null)

  const iceEntries = useMemo(() => {
    if (!iceColumn || rows.length === 0) return []
    return extractIceList(rows, iceColumn)
  }, [iceColumn, rows])

  const pastedIceEntries = useMemo(() => parsePastedIceList(pasteText), [pasteText])

  const displayResults = useMemo(() => results.map(displayRow), [results])

  const filterOptions = useMemo(() => {
    const found = displayResults.filter((r) => r.found)
    return {
      tribunals: uniqueSorted(found.map((r) => r.tribunal)),
      statuses: uniqueSorted(found.map((r) => r.status)),
      sources: uniqueSorted(found.map((r) => r.sourceKey || r.source)),
      formes: uniqueSorted(found.map((r) => r.forme)),
      hasNotFound: displayResults.some(isNotFoundResult),
    }
  }, [displayResults])

  const filteredResults = useMemo(() => {
    return displayResults.filter((row) => {
      if (filterStatus === NOT_FOUND) {
        if (!isNotFoundResult(row)) return false
      } else if (
        !row.found &&
        (filterTribunal !== ALL || filterStatus !== ALL || filterSource !== ALL || filterForme !== ALL)
      ) {
        return false
      }
      if (filterTribunal !== ALL && row.tribunal !== filterTribunal) return false
      if (filterStatus !== ALL && filterStatus !== NOT_FOUND && row.status !== filterStatus) return false
      if (filterSource !== ALL) {
        const key = row.sourceKey || row.source
        if (key !== filterSource && sourceLabel(filterSource) !== row.source) return false
      }
      if (filterForme !== ALL && row.forme !== filterForme) return false
      if (filterInscription !== ALL) {
        const current = inscriptions[row.ice] || ''
        if (filterInscription === '__pending__') {
          if (current) return false
        } else if (current !== filterInscription) {
          return false
        }
      }
      return true
    })
  }, [displayResults, filterTribunal, filterStatus, filterSource, filterForme, filterInscription, inscriptions])

  const stats = useMemo(() => {
    const found = results.filter((r) => r.result?.found)
    const missing = results.filter((r) => r.status === 'done' && !r.result?.found)
    const invalid = results.filter((r) => normalizeIceValue(r.ice).length !== 15)
    return {
      total: results.length || iceEntries.length,
      found: found.length,
      missing: missing.length,
      invalid: invalid.length,
    }
  }, [results, iceEntries.length])

  const verificationDone = results.length > 0 && results.every((r) => r.status === 'done' || r.status === 'error')
  const pendingValidationCount = results.filter((r) => !inscriptions[r.ice]).length
  const allValidated = verificationDone && results.length > 0 && pendingValidationCount === 0

  const selectedList = useMemo(
    () => lists.find((item) => item.id === selectedListId) || null,
    [lists, selectedListId],
  )

  const savedFilterOptions = useMemo(() => {
    return {
      tribunals: uniqueSorted(savedRows.map((r) => r.tribunal || '')),
      statuses: uniqueSorted(savedRows.map((r) => r.status || '')),
      hasNotFound: savedRows.some((r) => !r.found),
      sources: uniqueSorted(savedRows.map((r) => r.source || '')),
      formes: uniqueSorted(savedRows.map((r) => r.forme_juridique || '')),
      inscriptions: uniqueSorted(savedRows.map((r) => r.status_inscription || '')),
    }
  }, [savedRows])

  const filteredSavedRows = useMemo(() => {
    return savedRows.filter((row) => {
      if (savedFilterTribunal !== ALL && (row.tribunal || '') !== savedFilterTribunal) return false
      if (savedFilterStatus === NOT_FOUND) {
        if (row.found) return false
      } else if (savedFilterStatus !== ALL && (row.status || '') !== savedFilterStatus) {
        return false
      }
      if (savedFilterSource !== ALL && (row.source || '') !== savedFilterSource) return false
      if (savedFilterForme !== ALL && (row.forme_juridique || '') !== savedFilterForme) return false
      if (savedFilterInscription !== ALL) {
        const current = row.status_inscription || ''
        if (savedFilterInscription === '__pending__') {
          if (current) return false
        } else if (current !== savedFilterInscription) {
          return false
        }
      }
      return true
    })
  }, [
    savedRows,
    savedFilterTribunal,
    savedFilterStatus,
    savedFilterSource,
    savedFilterForme,
    savedFilterInscription,
  ])

  async function loadLists() {
    setListsLoading(true)
    try {
      const items = await listVerifiedIceLists()
      setLists(items)
      setPreviewListId((current) => {
        if (current && items.some((item) => item.id === current)) return current
        return items[0]?.id || ''
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger les listes enregistrées.')
    } finally {
      setListsLoading(false)
    }
  }

  async function openSavedList(listId: string) {
    setSelectedListId(listId)
    setPreviewListId(listId)
    setSavedFilterTribunal(ALL)
    setSavedFilterStatus(ALL)
    setSavedFilterSource(ALL)
    setSavedFilterForme(ALL)
    setSavedFilterInscription(ALL)
    setSavedLoading(true)
    setError('')
    try {
      const items = await getVerifiedIceRows(listId)
      setSavedRows(items)
      const list = lists.find((item) => item.id === listId)
      const excelColumns = savedExcelColumnsFor(list, items)
      setVisibleSavedExcelColumns(excelColumns)
      setVisibleSavedResultColumns(DEFAULT_RESULT_COLUMNS)
    } catch (err) {
      setSavedRows([])
      setVisibleSavedExcelColumns([])
      setError(err instanceof Error ? err.message : 'Impossible de charger les lignes.')
    } finally {
      setSavedLoading(false)
    }
  }

  async function showSelectedTable() {
    if (!previewListId) {
      setError('Sélectionnez une table à afficher.')
      return
    }
    await openSavedList(previewListId)
  }

  useEffect(() => {
    void loadLists()
  }, [])

  useEffect(() => {
    if (tab === 'saved') {
      void loadLists()
    }
  }, [tab])

  async function onFile(file: File) {
    setError('')
    setSuccess('')
    setResults([])
    setInscriptions({})
    setStep(1)
    setProgress(null)
    setFilterTribunal(ALL)
    setFilterStatus(ALL)
    setFilterSource(ALL)
    setFilterForme(ALL)
    setFilterInscription(ALL)
    setFileName(file.name)
    setInputSource('excel')
    setPasteText('')
    setReadProgress(0)
    try {
      const preview = await parseExcelSheetPreview(file, setReadProgress)
      if (preview.columns.length === 0) {
        throw new Error('Aucune colonne détectée dans le fichier.')
      }
      setColumns(preview.columns)
      setRows(preview.rows)
      setIceColumn(preview.suggestedIceColumn)
      setVisibleExcelColumns(preview.columns)
    } catch (err) {
      setColumns([])
      setRows([])
      setIceColumn('')
      setVisibleExcelColumns([])
      setInputSource('')
      setError(err instanceof Error ? err.message : 'Lecture Excel impossible')
    } finally {
      setReadProgress(null)
    }
  }

  function resetVerifySession() {
    setError('')
    setSuccess('')
    setResults([])
    setInscriptions({})
    setSelectedValidateIces([])
    setStep(1)
    setProgress(null)
    setFilterTribunal(ALL)
    setFilterStatus(ALL)
    setFilterSource(ALL)
    setFilterForme(ALL)
    setFilterInscription(ALL)
  }

  function applyPastedIces(text = pasteText) {
    const parsed = parsePastedIceList(text)
    if (parsed.length === 0) {
      setError('Aucun ICE détecté dans le texte collé.')
      return
    }
    resetVerifySession()
    setPasteText(text)
    setInputSource('paste')
    setFileName(PASTE_SOURCE_NAME)
    setColumns([MANUAL_ICE_COLUMN])
    setRows(parsed.map((entry) => ({ [MANUAL_ICE_COLUMN]: entry.raw })))
    setIceColumn(MANUAL_ICE_COLUMN)
    setVisibleExcelColumns([MANUAL_ICE_COLUMN])
  }

  async function runVerification() {
    setError('')
    setSuccess('')
    if (!iceColumn) {
      setError('Sélectionnez la colonne contenant les ICE.')
      return
    }
    if (iceEntries.length === 0) {
      setError('Aucun ICE trouvé dans la colonne sélectionnée.')
      return
    }

    const initial: RowResult[] = iceEntries.map((entry) => ({
      ice: entry.ice,
      raw: entry.raw,
      rowIndex: entry.rowIndex,
      status: entry.ice.length === 15 ? 'pending' : 'error',
      message: entry.ice.length === 15 ? undefined : 'ICE invalide (15 chiffres attendus)',
    }))
    setResults(initial)
    setInscriptions({})
    setSelectedValidateIces([])
    setStep(1)
    setRunning(true)
    setProgress({ done: 0, total: iceEntries.length })
    setFilterTribunal(ALL)
    setFilterStatus(ALL)
    setFilterSource(ALL)
    setFilterForme(ALL)
    setFilterInscription(ALL)

    try {
      const validIces = iceEntries.filter((e) => e.ice.length === 15).map((e) => e.ice)
      const verified = await verifyIceList(validIces, {
        batchSize: 3,
        onProgress: (done, total) => setProgress({ done, total }),
      })
      const byIce = new Map(verified.map((item) => [item.ice, item]))

      setResults((prev) =>
        prev.map((row) => {
          if (row.ice.length !== 15) return row
          const result = byIce.get(row.ice)
          if (!result) {
            return { ...row, status: 'error', message: 'Résultat manquant' }
          }
          return {
            ...row,
            status: 'done',
            result,
            message: result.found ? undefined : result.error || 'Non trouvé',
          }
        }),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vérification impossible')
    } finally {
      setRunning(false)
    }
  }

  function setRowInscription(ice: string, status: InscriptionStatus) {
    setInscriptions((prev) => ({ ...prev, [ice]: status }))
  }

  const visibleValidateIces = useMemo(
    () => filteredResults.map((row) => row.ice).filter(Boolean),
    [filteredResults],
  )
  const selectedVisibleValidateIces = useMemo(
    () => visibleValidateIces.filter((ice) => selectedValidateIces.includes(ice)),
    [visibleValidateIces, selectedValidateIces],
  )
  const allVisibleValidateSelected =
    visibleValidateIces.length > 0 && selectedVisibleValidateIces.length === visibleValidateIces.length

  useEffect(() => {
    if (validateSelectAllRef.current) {
      validateSelectAllRef.current.indeterminate =
        selectedVisibleValidateIces.length > 0 && !allVisibleValidateSelected
    }
  }, [selectedVisibleValidateIces.length, allVisibleValidateSelected])

  function toggleValidateSelectAll() {
    setSelectedValidateIces((prev) => {
      if (allVisibleValidateSelected) {
        return prev.filter((ice) => !visibleValidateIces.includes(ice))
      }
      return [...new Set([...prev, ...visibleValidateIces])]
    })
  }

  function toggleValidateRow(ice: string) {
    setSelectedValidateIces((prev) =>
      prev.includes(ice) ? prev.filter((item) => item !== ice) : [...prev, ice],
    )
  }

  function applyBulkValidate(status: InscriptionStatus) {
    if (selectedVisibleValidateIces.length === 0) return
    setInscriptions((prev) => {
      const next = { ...prev }
      for (const ice of selectedVisibleValidateIces) next[ice] = status
      return next
    })
  }

  function listExportDbColumns(): { key: ExportDbColumnKey; label: string }[] {
    return [...RESULT_COLUMNS, { key: 'resultat', label: 'Résultat' }]
  }

  function openExportModal(source: ExportSource) {
    const excel = source === 'saved' ? savedExcelColumns : columns
    setExportSource(source)
    setExportExcelColumns(excel)
    setExportDbColumns(listExportDbColumns().map((column) => column.key))
    setExportOpen(true)
  }

  function toggleExportExcelColumn(column: string) {
    setExportExcelColumns((prev) =>
      prev.includes(column) ? prev.filter((item) => item !== column) : [...prev, column],
    )
  }

  function toggleExportDbColumn(column: ExportDbColumnKey) {
    setExportDbColumns((prev) =>
      prev.includes(column) ? prev.filter((item) => item !== column) : [...prev, column],
    )
  }

  function verifyExportDbValue(row: ReturnType<typeof displayRow>, column: ExportDbColumnKey) {
    if (column === 'ice') return row.ice
    if (column === 'nom') return row.nom
    if (column === 'status') return row.status || row.message
    if (column === 'province') return row.province
    if (column === 'tribunal') return row.tribunal
    if (column === 'activite') return row.activite
    if (column === 'forme') return row.forme
    if (column === 'source') return row.source
    if (column === 'inscription') return inscriptionLabel(inscriptions[row.ice])
    return row.found ? 'Trouvé' : row.message || 'Non trouvé'
  }

  function savedExportDbValue(row: VerifiedIceRow, column: ExportDbColumnKey) {
    if (column === 'ice') return row.ice
    if (column === 'nom') return row.nom || ''
    if (column === 'status') return row.status || (!row.found ? NOT_FOUND_LABEL : '')
    if (column === 'province') return row.province || ''
    if (column === 'tribunal') return row.tribunal || ''
    if (column === 'activite') return row.activite || ''
    if (column === 'forme') return row.forme_juridique || ''
    if (column === 'source') return row.source ? sourceLabel(row.source) : ''
    if (column === 'inscription') return inscriptionLabel(row.status_inscription)
    return row.found ? 'Trouvé' : 'Non trouvé'
  }

  function confirmExport() {
    const excelAvailable = exportSource === 'saved' ? savedExcelColumns : columns
    const selectedExcel = excelAvailable.filter((column) => exportExcelColumns.includes(column))
    const dbAvailable = listExportDbColumns()
    const selectedDb = dbAvailable.filter((column) => exportDbColumns.includes(column.key))
    if (selectedExcel.length + selectedDb.length === 0) return

    const headers = [...selectedExcel, ...selectedDb.map((column) => column.label)]
    const groupHeaders = [
      ...selectedExcel.map((_, index) => (index === 0 ? 'EXCEL' : '')),
      ...selectedDb.map((_, index) => (index === 0 ? 'Database' : '')),
    ]

    const dataRows =
      exportSource === 'saved'
        ? filteredSavedRows.map((row) => {
            const excel = parseExcelData(row.excel_data)
            return [
              ...selectedExcel.map((column) => excel[column] || ''),
              ...selectedDb.map((column) => savedExportDbValue(row, column.key)),
            ]
          })
        : filteredResults.map((row) => [
            ...selectedExcel.map((column) => excelValue(row.rowIndex, column)),
            ...selectedDb.map((column) => verifyExportDbValue(row, column.key)),
          ])

    const sheet = XLSX.utils.aoa_to_sheet([groupHeaders, headers, ...dataRows])
    const merges: { s: { r: number; c: number }; e: { r: number; c: number } }[] = []
    if (selectedExcel.length > 0) {
      merges.push({
        s: { r: 0, c: 0 },
        e: { r: 0, c: selectedExcel.length - 1 },
      })
    }
    if (selectedDb.length > 0) {
      merges.push({
        s: { r: 0, c: selectedExcel.length },
        e: { r: 0, c: selectedExcel.length + selectedDb.length - 1 },
      })
    }
    sheet['!merges'] = merges
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(
      workbook,
      sheet,
      exportSource === 'saved' ? 'Donnees verifiees' : 'Verification ICE',
    )
    const slug =
      exportSource === 'saved'
        ? selectedList?.name?.replace(/[^\w\-]+/g, '_') || 'liste'
        : 'verification-ice'
    XLSX.writeFile(workbook, `${slug}-${Date.now()}.xlsx`)
    setExportOpen(false)
  }

  function openSaveCreate() {
    setSaveMode('create')
    setSaveName(fileName ? fileName.replace(/\.(xlsx|xls)$/i, '') : inputSource === 'paste' ? PASTE_SOURCE_NAME : '')
    setSaveDescription('')
    setSaveTargetId('')
    setSaveOpen(true)
  }

  function openSaveAppend() {
    setSaveMode('append')
    setSaveTargetId(lists[0]?.id || selectedListId || '')
    setSaveName('')
    setSaveDescription('')
    setSaveOpen(true)
    if (lists.length === 0) void loadLists()
  }

  function excelSnapshot(rowIndex: number) {
    const source = rows[rowIndex] || {}
    const snapshot: Record<string, string> = {}
    for (const column of columns) {
      snapshot[column] = source[column] || ''
    }
    return snapshot
  }

  function rowsReadyToSave() {
    const visibleIces = new Set(filteredResults.map((row) => row.ice))
    return results
      .filter((r) => visibleIces.has(r.ice) && r.status === 'done' && r.result)
      .map((r) => ({
        ...resultToRowInput(r.result!, inscriptions[r.ice] || ''),
        excel_data: excelSnapshot(r.rowIndex),
      }))
  }

  async function onSaveSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')
    const payloadRows = rowsReadyToSave()
    if (payloadRows.length === 0) {
      setError('Aucune ligne filtrée à enregistrer.')
      return
    }
    if (!allValidated) {
      setError('Validez, rejetez ou réservez chaque ligne avant l’enregistrement.')
      return
    }

    setSaving(true)
    try {
      let listId = saveTargetId
      if (saveMode === 'create') {
        if (!saveName.trim()) {
          throw new Error('Le nom de la table est obligatoire.')
        }
        const created = await createVerifiedIceList({
          name: saveName,
          description: saveDescription,
          createdBy: user?.id,
          excelColumns: columns,
        })
        listId = created.id
      } else if (!listId) {
        throw new Error('Sélectionnez une table existante.')
      } else {
        const existing = lists.find((item) => item.id === listId)
        if (existing) {
          const merged = [...parseExcelColumns(existing.excel_columns)]
          for (const column of columns) {
            if (!merged.includes(column)) merged.push(column)
          }
          await updateVerifiedIceList(existing.id, {
            name: existing.name,
            description: existing.description,
            excelColumns: merged,
          })
        }
      }

      const { created, updated } = await upsertVerifiedIceRows(listId, payloadRows)
      setSaveOpen(false)
      setSuccess(
        saveMode === 'create'
          ? `Table enregistrée (${created} ligne${created > 1 ? 's' : ''}). Vous pouvez filtrer à nouveau et enregistrer une autre table.`
          : `Table mise à jour (${created} ajoutée${created > 1 ? 's' : ''}, ${updated} mise${updated > 1 ? 's' : ''} à jour). Vous pouvez continuer sur Enregistrement.`,
      )
      await loadLists()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible')
    } finally {
      setSaving(false)
    }
  }

  async function onDeleteList(list: VerifiedIceList) {
    if (!window.confirm(`Supprimer la table « ${list.name} » et toutes ses lignes ?`)) return
    setError('')
    try {
      await deleteVerifiedIceList(list.id)
      if (selectedListId === list.id) {
        setSelectedListId(null)
        setSavedRows([])
      }
      if (previewListId === list.id) {
        setPreviewListId('')
      }
      await loadLists()
      setSuccess('Table supprimée.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible')
    }
  }

  const saveableFilteredCount = rowsReadyToSave().length
  const filtersActive =
    filterTribunal !== ALL ||
    filterStatus !== ALL ||
    filterSource !== ALL ||
    filterForme !== ALL ||
    filterInscription !== ALL
  const canSave = !running && allValidated && saveableFilteredCount > 0
  const stepResultColumns = RESULT_COLUMNS.filter((column) => column.steps.includes(step))
  const shownResultColumns = stepResultColumns.filter((column) => visibleResultColumns.includes(column.key))
  const shownExcelColumns = columns.filter((column) => visibleExcelColumns.includes(column))
  const savedExcelColumns = savedExcelColumnsFor(selectedList, savedRows)
  const shownSavedExcelColumns = savedExcelColumns.filter((column) => visibleSavedExcelColumns.includes(column))
  const shownSavedResultColumns = RESULT_COLUMNS.filter((column) => visibleSavedResultColumns.includes(column.key))

  function toggleExcelColumn(column: string) {
    setVisibleExcelColumns((prev) =>
      prev.includes(column) ? prev.filter((item) => item !== column) : [...prev, column],
    )
  }

  function toggleResultColumn(column: ResultColumnKey) {
    setVisibleResultColumns((prev) =>
      prev.includes(column) ? prev.filter((item) => item !== column) : [...prev, column],
    )
  }

  function toggleSavedExcelColumn(column: string) {
    setVisibleSavedExcelColumns((prev) =>
      prev.includes(column) ? prev.filter((item) => item !== column) : [...prev, column],
    )
  }

  function toggleSavedResultColumn(column: ResultColumnKey) {
    setVisibleSavedResultColumns((prev) =>
      prev.includes(column) ? prev.filter((item) => item !== column) : [...prev, column],
    )
  }

  function excelValue(rowIndex: number, column: string) {
    return rows[rowIndex]?.[column]?.trim() || ''
  }

  function VerifyFilters({
    idPrefix,
    showInscription = false,
  }: {
    idPrefix: string
    showInscription?: boolean
  }) {
    return (
      <div className="form-grid verificateur-filters">
        <div className="field">
          <label htmlFor={`${idPrefix}-tribunal`}>Tribunal</label>
          <select
            id={`${idPrefix}-tribunal`}
            value={filterTribunal}
            onChange={(e) => setFilterTribunal(e.target.value)}
          >
            <option value={ALL}>Tous</option>
            {filterOptions.tribunals.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-status`}>Status</label>
          <select
            id={`${idPrefix}-status`}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value={ALL}>Tous</option>
            {filterOptions.hasNotFound ? <option value={NOT_FOUND}>{NOT_FOUND_LABEL}</option> : null}
            {filterOptions.statuses.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-source`}>Source</label>
          <select
            id={`${idPrefix}-source`}
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value)}
          >
            <option value={ALL}>Toutes</option>
            {filterOptions.sources.map((value) => (
              <option key={value} value={value}>
                {sourceLabel(value)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-forme`}>Forme Juridique</label>
          <select
            id={`${idPrefix}-forme`}
            value={filterForme}
            onChange={(e) => setFilterForme(e.target.value)}
          >
            <option value={ALL}>Toutes</option>
            {filterOptions.formes.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        {showInscription ? (
          <div className="field">
            <label htmlFor={`${idPrefix}-inscription`}>Status Inscription</label>
            <select
              id={`${idPrefix}-inscription`}
              value={filterInscription}
              onChange={(e) => setFilterInscription(e.target.value)}
            >
              <option value={ALL}>Tous</option>
              <option value="__pending__">En attente</option>
              <option value="valide">Validé</option>
              <option value="rejete">Rejeté</option>
              <option value="reserve">Réservé</option>
            </select>
          </div>
        ) : null}
      </div>
    )
  }

  function BulkInscriptionBar({
    selectedCount,
    disabled,
    onApply,
  }: {
    selectedCount: number
    disabled?: boolean
    onApply: (status: InscriptionStatus) => void
  }) {
    return (
      <div className="verificateur-bulk-bar">
        <span className="muted">
          {selectedCount} ligne{selectedCount > 1 ? 's' : ''} sélectionnée{selectedCount > 1 ? 's' : ''}
        </span>
        <InscriptionActions
          onChange={onApply}
          disabled={disabled || selectedCount === 0}
        />
      </div>
    )
  }

  function InscriptionActions({
    current,
    onChange,
    disabled,
  }: {
    current?: string
    onChange: (status: InscriptionStatus) => void
    disabled?: boolean
  }) {
    return (
      <div className="verificateur-inscription-actions">
        {INSCRIPTION_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`icon-action ${option.tone}${current === option.value ? ' is-selected' : ''}`}
            onClick={() => onChange(option.value)}
            disabled={disabled}
            title={option.label}
            aria-label={option.label}
            aria-pressed={current === option.value}
          >
            <InscriptionIcon value={option.value} />
          </button>
        ))}
      </div>
    )
  }

  function ColumnPicker({ id }: { id: string }) {
    const showResultColumns = results.length > 0
    return (
      <details
        className="column-picker verificateur-column-picker"
        open={openColumnPicker === id}
        onToggle={(event) => {
          const open = (event.target as HTMLDetailsElement).open
          setOpenColumnPicker((current) => (open ? id : current === id ? null : current))
        }}
      >
        <summary>
          Colonnes · {shownExcelColumns.length + (showResultColumns ? shownResultColumns.length : 0)}
        </summary>
        <div className="column-picker-panel">
          <p className="muted">
            {showResultColumns
              ? 'Choisissez les colonnes Excel et du tableau à afficher.'
              : 'Choisissez les colonnes Excel à afficher.'}
          </p>
          {columns.length > 0 ? (
            <div>
              <div className="verificateur-column-group">
                <ExcelDocIcon />
                <strong>Colonnes Excel</strong>
              </div>
              <div className="column-picker-grid">
                {columns.map((column) => {
                  const checked = visibleExcelColumns.includes(column)
                  return (
                    <label
                      key={`excel-${column}`}
                      className={`column-picker-option${checked ? ' is-checked' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleExcelColumn(column)}
                      />
                      <ExcelDocIcon />
                      <span>{column}</span>
                    </label>
                  )
                })}
              </div>
            </div>
          ) : null}
          {showResultColumns ? (
            <div>
              <div className="verificateur-column-group">
                <strong>Colonnes du tableau</strong>
              </div>
              <div className="column-picker-grid">
                {stepResultColumns.map((column) => {
                  const checked = visibleResultColumns.includes(column.key)
                  return (
                    <label
                      key={column.key}
                      className={`column-picker-option${checked ? ' is-checked' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleResultColumn(column.key)}
                      />
                      <span>{column.label}</span>
                    </label>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>
      </details>
    )
  }

  function ExcelPreviewTable() {
    if (shownExcelColumns.length === 0) {
      return <p className="muted">Sélectionnez au moins une colonne Excel à afficher.</p>
    }
    return (
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              {shownExcelColumns.map((column) => (
                <th key={column}>
                  <span className="verificateur-excel-col">
                    <ExcelDocIcon />
                    {column}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={`excel-row-${rowIndex}`}>
                {shownExcelColumns.map((column) => (
                  <td key={`${rowIndex}-${column}`}>{row[column] || '—'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  function ResultCell({
    row,
    column,
  }: {
    row: ReturnType<typeof displayRow>
    column: ResultColumnKey
  }) {
    if (column === 'ice') {
      return (
        <td>
          <code>{row.ice || '—'}</code>
        </td>
      )
    }
    if (column === 'nom') return <td>{row.nom || (row.pending ? '…' : '—')}</td>
    if (column === 'status') {
      return (
        <td>
          {row.status ? (
            <span className={`badge ${statusBadgeClass(row.status)}`}>{row.status}</span>
          ) : row.message ? (
            <span className="badge badge-draft">{row.message}</span>
          ) : (
            '—'
          )}
        </td>
      )
    }
    if (column === 'province') return <td>{row.province || '—'}</td>
    if (column === 'tribunal') return <td>{row.tribunal || '—'}</td>
    if (column === 'activite') {
      return (
        <td className="verificateur-activite" title={row.activite || undefined}>
          {truncateActivite(row.activite || '')}
        </td>
      )
    }
    if (column === 'forme') return <td>{row.forme || (row.pending ? '…' : '—')}</td>
    if (column === 'source') {
      return (
        <td>
          {row.source ? (
            <span className="verificateur-source">{row.source}</span>
          ) : row.pending ? (
            '…'
          ) : (
            '—'
          )}
        </td>
      )
    }
    return (
      <td>
        <span className={`badge ${inscriptionBadgeClass(inscriptions[row.ice])}`}>
          {inscriptionLabel(inscriptions[row.ice])}
        </span>
      </td>
    )
  }

  function ResultsTable({
    mode,
  }: {
    mode: 'verify' | 'validate' | 'register'
  }) {
    const selectable = mode === 'validate'
    const resultColumns = shownResultColumns.filter((column) =>
      mode === 'register' ? true : column.key !== 'inscription',
    )
    const hasPreviewColumns = shownExcelColumns.length + resultColumns.length > 0
    return (
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              {selectable ? (
                <th className="verificateur-check-col">
                  <input
                    ref={validateSelectAllRef}
                    type="checkbox"
                    checked={allVisibleValidateSelected}
                    onChange={toggleValidateSelectAll}
                    aria-label="Tout sélectionner"
                    disabled={visibleValidateIces.length === 0}
                  />
                </th>
              ) : null}
              {shownExcelColumns.map((column) => (
                <th key={`excel-${column}`}>
                  <span className="verificateur-excel-col">
                    <ExcelDocIcon />
                    {column}
                  </span>
                </th>
              ))}
              {resultColumns.map((column) => (
                <th key={column.key}>{column.label}</th>
              ))}
              {mode === 'validate' ? <th>Validation</th> : null}
            </tr>
          </thead>
          <tbody>
            {hasPreviewColumns
              ? filteredResults.map((row) => (
                  <tr
                    key={`${row.ice}-${row.rowIndex}`}
                    className={selectable && selectedValidateIces.includes(row.ice) ? 'is-selected' : undefined}
                  >
                    {selectable ? (
                      <td className="verificateur-check-col">
                        <input
                          type="checkbox"
                          checked={selectedValidateIces.includes(row.ice)}
                          onChange={() => toggleValidateRow(row.ice)}
                          aria-label={`Sélectionner ${row.ice}`}
                        />
                      </td>
                    ) : null}
                    {shownExcelColumns.map((column) => (
                      <td key={`${row.rowIndex}-${column}`}>{excelValue(row.rowIndex, column) || '—'}</td>
                    ))}
                    {resultColumns.map((column) => (
                      <ResultCell key={column.key} row={row} column={column.key} />
                    ))}
                    {mode === 'validate' ? (
                      <td>
                        <InscriptionActions
                          current={inscriptions[row.ice]}
                          onChange={(status) => setRowInscription(row.ice, status)}
                          disabled={running}
                        />
                      </td>
                    ) : null}
                  </tr>
                ))
              : null}
            {!hasPreviewColumns ? (
              <tr>
                <td
                  colSpan={Math.max(
                    1,
                    (selectable ? 1 : 0) + shownExcelColumns.length + resultColumns.length + (mode === 'validate' ? 1 : 0),
                  )}
                  className="muted"
                >
                  Sélectionnez au moins une colonne à afficher.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Vérificateur ICE</h1>
          <p>
            Vérifiez les ICE, validez l’inscription des TPME, puis enregistrez la table finale.
          </p>
        </div>
      </div>

      <div className="approval-switch" role="tablist" aria-label="Sections vérificateur">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'verify'}
          className={`approval-switch-btn ${tab === 'verify' ? 'is-active' : ''}`}
          onClick={() => {
            setTab('verify')
            setError('')
            setSuccess('')
          }}
        >
          <span className="approval-switch-label">Vérification</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'saved'}
          className={`approval-switch-btn ${tab === 'saved' ? 'is-active' : ''}`}
          onClick={() => {
            setTab('saved')
            setError('')
            setSuccess('')
          }}
        >
          <span className="approval-switch-label">Données vérifiées</span>
          <span className="approval-switch-count">{lists.length}</span>
        </button>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}
      {success ? <div className="alert alert-success">{success}</div> : null}

      {tab === 'verify' ? (
        <>
          <div className="verificateur-steps" role="tablist" aria-label="Étapes de vérification">
            <button
              type="button"
              className={`verificateur-step ${step === 1 ? 'is-active' : ''} ${verificationDone ? 'is-done' : ''}`}
              onClick={() => setStep(1)}
            >
              <span>1</span>
              Vérification
            </button>
            <button
              type="button"
              className={`verificateur-step ${step === 2 ? 'is-active' : ''} ${allValidated ? 'is-done' : ''}`}
              onClick={() => verificationDone && setStep(2)}
              disabled={!verificationDone}
            >
              <span>2</span>
              Validation
            </button>
            <button
              type="button"
              className={`verificateur-step ${step === 3 ? 'is-active' : ''}`}
              onClick={() => allValidated && setStep(3)}
              disabled={!allValidated}
            >
              <span>3</span>
              Enregistrement
            </button>
          </div>

          {step === 1 ? (
            <>
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Vérification</h2>
                    <p>Importez un Excel ou collez plusieurs ICE d’un coup, puis lancez la vérification.</p>
                  </div>
                </div>
                <ExcelDropzone
                  onFile={onFile}
                  fileName={inputSource === 'excel' ? fileName : ''}
                  hint="Glissez un fichier .xlsx / .xls contenant au moins une colonne ICE"
                  progress={readProgress}
                />
                <div className="verificateur-paste">
                  <p className="verificateur-or">ou</p>
                  <div className="field">
                    <label htmlFor="ice-paste">Coller une liste d’ICE</label>
                    <textarea
                      id="ice-paste"
                      value={pasteText}
                      onChange={(e) => setPasteText(e.target.value)}
                      onPaste={(e) => {
                        const text = e.clipboardData.getData('text')
                        if (!text.trim()) return
                        e.preventDefault()
                        applyPastedIces(text)
                      }}
                      placeholder={'Un ICE par ligne, ou séparés par virgule / espace\n001122334455667\n001122334455668'}
                      disabled={running}
                    />
                    <p className="field-hint">
                      Collez une colonne Excel, une liste, ou plusieurs ICE séparés. Les ICE sont chargés
                      automatiquement au collage.
                      {pastedIceEntries.length > 0
                        ? ` ${pastedIceEntries.length} ICE détecté${pastedIceEntries.length > 1 ? 's' : ''}.`
                        : ''}
                    </p>
                  </div>
                  <div className="verificateur-actions">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => applyPastedIces()}
                      disabled={running || pastedIceEntries.length === 0}
                    >
                      Charger les ICE collés
                    </button>
                    {inputSource === 'paste' ? (
                      <span className="muted">
                        {iceEntries.length} ICE prêt{iceEntries.length > 1 ? 's' : ''} à vérifier
                      </span>
                    ) : null}
                  </div>
                </div>
              </section>

              {columns.length > 0 ? (
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Colonne ICE</h2>
                      <p>
                        {rows.length} ligne{rows.length > 1 ? 's' : ''} · {iceEntries.length} ICE unique
                        {iceEntries.length > 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="form-grid verificateur-setup">
                    <div className="field">
                      <label htmlFor="ice-column">Colonne contenant l’ICE</label>
                      <select
                        id="ice-column"
                        value={iceColumn}
                        onChange={(e) => {
                          setIceColumn(e.target.value)
                          setResults([])
                          setInscriptions({})
                          setProgress(null)
                          setStep(1)
                        }}
                        disabled={running}
                      >
                        {columns.map((col) => (
                          <option key={col} value={col}>
                            {col}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="verificateur-actions">
                      <button
                        type="button"
                        className="btn btn-accent"
                        onClick={() => void runVerification()}
                        disabled={running || iceEntries.length === 0}
                      >
                        {running ? 'Vérification…' : 'Lancer la vérification'}
                      </button>
                      {progress ? (
                        <span className="muted">
                          {progress.done} / {progress.total} traités
                        </span>
                      ) : null}
                    </div>
                  </div>
                </section>
              ) : null}

              {columns.length > 0 ? (
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>
                        {results.length > 0
                          ? 'Résultats de vérification'
                          : inputSource === 'paste'
                            ? 'Aperçu des ICE collés'
                            : 'Aperçu Excel'}
                      </h2>
                      <p>
                        {results.length > 0
                          ? `${stats.found} trouvé${stats.found > 1 ? 's' : ''} · ${stats.missing} non trouvé${
                              stats.missing > 1 ? 's' : ''
                            }${stats.invalid ? ` · ${stats.invalid} invalide${stats.invalid > 1 ? 's' : ''}` : ''} · ${
                              filteredResults.length
                            } affichée${filteredResults.length > 1 ? 's' : ''}`
                          : `${rows.length} ligne${rows.length > 1 ? 's' : ''} · ${shownExcelColumns.length} colonne${
                              shownExcelColumns.length > 1 ? 's' : ''
                            } affichée${shownExcelColumns.length > 1 ? 's' : ''}`}
                      </p>
                    </div>
                    <div className="verificateur-actions">
                      <ColumnPicker id="verify-columns" />
                      {results.length > 0 ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => openExportModal('verify')}
                            disabled={running}
                          >
                            Exporter
                          </button>
                          <button
                            type="button"
                            className="btn btn-accent btn-sm"
                            onClick={() => setStep(2)}
                            disabled={!verificationDone}
                          >
                            Passer à la validation
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {results.length > 0 && running && progress ? (
                    <div className="verificateur-progress" aria-live="polite">
                      <div
                        className="verificateur-progress-bar"
                        style={{
                          width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%`,
                        }}
                      />
                    </div>
                  ) : null}

                  {results.length > 0 ? (
                    <>
                      <VerifyFilters idPrefix="verify-filter" />
                      <ResultsTable mode="verify" />
                    </>
                  ) : (
                    <ExcelPreviewTable />
                  )}
                </section>
              ) : null}
            </>
          ) : null}

          {step === 2 ? (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Validation</h2>
                  <p>
                    Filtrez les lignes, sélectionnez-les, puis validez, rejetez ou réservez en une fois. Chaque
                    ligne doit être traitée.
                  </p>
                </div>
                <div className="verificateur-actions">
                  <ColumnPicker id="validate-results" />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => openExportModal('verify')}
                    disabled={running}
                  >
                    Exporter
                  </button>
                  <span className="muted">
                    {results.length - pendingValidationCount} / {results.length} traitée
                    {results.length > 1 ? 's' : ''}
                  </span>
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={() => setStep(3)}
                    disabled={!allValidated}
                  >
                    Passer à l’enregistrement
                  </button>
                </div>
              </div>
              <VerifyFilters idPrefix="validate-filter" showInscription />
              <BulkInscriptionBar
                selectedCount={selectedVisibleValidateIces.length}
                disabled={running}
                onApply={applyBulkValidate}
              />
              <ResultsTable mode="validate" />
            </section>
          ) : null}

          {step === 3 ? (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Enregistrement</h2>
                  <p>
                    Filtrez la table finale, puis enregistrez les lignes affichées comme table dédiée dans
                    Données vérifiées.
                    {` · ${filteredResults.length} / ${results.length} ligne${results.length > 1 ? 's' : ''}`}
                  </p>
                </div>
                <div className="verificateur-actions">
                  <ColumnPicker id="register-results" />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => openExportModal('verify')}
                  >
                    Exporter
                  </button>
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={openSaveCreate}
                    disabled={!canSave}
                  >
                    Enregistrer
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={openSaveAppend}
                    disabled={!canSave}
                  >
                    Ajouter à une table
                  </button>
                </div>
              </div>
              <VerifyFilters idPrefix="register-filter" showInscription />
              <ResultsTable mode="register" />
            </section>
          ) : null}
        </>
      ) : (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Données vérifiées</h2>
              <p>Choisissez une table pour consulter les résultats enregistrés de la validation.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void loadLists()}>
              Actualiser
            </button>
          </div>

          <div className="form-grid verificateur-setup verificateur-table-picker">
            <div className="field">
              <label htmlFor="saved-table">Table</label>
              <select
                id="saved-table"
                value={previewListId}
                onChange={(e) => setPreviewListId(e.target.value)}
                disabled={listsLoading || lists.length === 0}
              >
                {lists.length === 0 ? <option value="">Aucune table enregistrée</option> : null}
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="verificateur-actions">
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => void showSelectedTable()}
                disabled={!previewListId || savedLoading}
              >
                Afficher Tableau
              </button>
              {listsLoading ? <span className="muted">Chargement…</span> : null}
            </div>
          </div>

          {!selectedList ? (
            <p className="muted">Aucune table affichée pour le moment.</p>
          ) : (
            <>
              <div className="panel-head">
                <div>
                  <h2>{selectedList.name}</h2>
                  <p>
                    {selectedList.description || 'Sans description'} · {filteredSavedRows.length} /{' '}
                    {savedRows.length} ligne{savedRows.length > 1 ? 's' : ''}
                  </p>
                </div>
                <div className="verificateur-actions">
                  <details
                    className="column-picker verificateur-column-picker"
                    open={openColumnPicker === 'saved-results'}
                    onToggle={(event) => {
                      const open = (event.target as HTMLDetailsElement).open
                      setOpenColumnPicker((current) => (open ? 'saved-results' : current === 'saved-results' ? null : current))
                    }}
                  >
                    <summary>
                      Colonnes · {shownSavedExcelColumns.length + shownSavedResultColumns.length}
                    </summary>
                    <div className="column-picker-panel">
                      <p className="muted">Choisissez les colonnes Excel et du tableau à afficher.</p>
                      {savedExcelColumns.length > 0 ? (
                        <div>
                          <div className="verificateur-column-group">
                            <ExcelDocIcon />
                            <strong>Colonnes Excel</strong>
                          </div>
                          <div className="column-picker-grid">
                            {savedExcelColumns.map((column) => {
                              const checked = visibleSavedExcelColumns.includes(column)
                              return (
                                <label
                                  key={`saved-excel-${column}`}
                                  className={`column-picker-option${checked ? ' is-checked' : ''}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleSavedExcelColumn(column)}
                                  />
                                  <ExcelDocIcon />
                                  <span>{column}</span>
                                </label>
                              )
                            })}
                          </div>
                        </div>
                      ) : (
                        <p className="muted">
                          Les colonnes Excel d’origine ne sont pas enregistrées pour cette table.
                        </p>
                      )}
                      <div>
                        <div className="verificateur-column-group">
                          <strong>Colonnes du tableau</strong>
                        </div>
                        <div className="column-picker-grid">
                          {RESULT_COLUMNS.map((column) => {
                            const checked = visibleSavedResultColumns.includes(column.key)
                            return (
                              <label
                                key={column.key}
                                className={`column-picker-option${checked ? ' is-checked' : ''}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleSavedResultColumn(column.key)}
                                />
                                <span>{column.label}</span>
                              </label>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </details>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => openExportModal('saved')}
                    disabled={savedRows.length === 0}
                  >
                    Exporter
                  </button>
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={() => {
                      setTab('verify')
                      setStep(1)
                      setSuccess(
                        `Vérifiez un nouveau fichier, puis utilisez « Ajouter à une table » pour enrichir « ${selectedList.name} ».`,
                      )
                    }}
                  >
                    Ajouter des lignes
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void onDeleteList(selectedList)}
                  >
                    Supprimer
                  </button>
                </div>
              </div>

              {savedLoading ? <p className="muted">Chargement des lignes…</p> : null}

              <div className="form-grid verificateur-filters">
                <div className="field">
                  <label htmlFor="saved-filter-tribunal">Tribunal</label>
                  <select
                    id="saved-filter-tribunal"
                    value={savedFilterTribunal}
                    onChange={(e) => setSavedFilterTribunal(e.target.value)}
                  >
                    <option value={ALL}>Tous</option>
                    {savedFilterOptions.tribunals.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="saved-filter-status">Status</label>
                  <select
                    id="saved-filter-status"
                    value={savedFilterStatus}
                    onChange={(e) => setSavedFilterStatus(e.target.value)}
                  >
                    <option value={ALL}>Tous</option>
                    {savedFilterOptions.hasNotFound ? (
                      <option value={NOT_FOUND}>{NOT_FOUND_LABEL}</option>
                    ) : null}
                    {savedFilterOptions.statuses.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="saved-filter-source">Source</label>
                  <select
                    id="saved-filter-source"
                    value={savedFilterSource}
                    onChange={(e) => setSavedFilterSource(e.target.value)}
                  >
                    <option value={ALL}>Toutes</option>
                    {savedFilterOptions.sources.map((value) => (
                      <option key={value} value={value}>
                        {sourceLabel(value)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="saved-filter-forme">Forme Juridique</label>
                  <select
                    id="saved-filter-forme"
                    value={savedFilterForme}
                    onChange={(e) => setSavedFilterForme(e.target.value)}
                  >
                    <option value={ALL}>Toutes</option>
                    {savedFilterOptions.formes.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="saved-filter-inscription">Status Inscription</label>
                  <select
                    id="saved-filter-inscription"
                    value={savedFilterInscription}
                    onChange={(e) => setSavedFilterInscription(e.target.value)}
                  >
                    <option value={ALL}>Tous</option>
                    <option value="__pending__">En attente</option>
                    <option value="valide">Validé</option>
                    <option value="rejete">Rejeté</option>
                    <option value="reserve">Réservé</option>
                  </select>
                </div>
              </div>

              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      {shownSavedExcelColumns.map((column) => (
                        <th key={`saved-excel-${column}`}>
                          <span className="verificateur-excel-col">
                            <ExcelDocIcon />
                            {column}
                          </span>
                        </th>
                      ))}
                      {shownSavedResultColumns.map((column) => (
                        <th key={column.key}>{column.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shownSavedExcelColumns.length + shownSavedResultColumns.length === 0 ? (
                      <tr>
                        <td className="muted">Sélectionnez au moins une colonne à afficher.</td>
                      </tr>
                    ) : (
                      filteredSavedRows.map((row) => {
                        const excel = parseExcelData(row.excel_data)
                        return (
                          <tr key={row.id}>
                            {shownSavedExcelColumns.map((column) => (
                              <td key={`${row.id}-${column}`}>{excel[column] || '—'}</td>
                            ))}
                            {shownSavedResultColumns.map((column) => {
                              if (column.key === 'ice') {
                                return (
                                  <td key={column.key}>
                                    <code>{row.ice}</code>
                                  </td>
                                )
                              }
                              if (column.key === 'nom') return <td key={column.key}>{row.nom || '—'}</td>
                              if (column.key === 'status') {
                                return (
                                  <td key={column.key}>
                                    {row.status ? (
                                      <span className={`badge ${statusBadgeClass(row.status)}`}>{row.status}</span>
                                    ) : !row.found ? (
                                      <span className="badge badge-draft">{NOT_FOUND_LABEL}</span>
                                    ) : (
                                      '—'
                                    )}
                                  </td>
                                )
                              }
                              if (column.key === 'province') return <td key={column.key}>{row.province || '—'}</td>
                              if (column.key === 'tribunal') return <td key={column.key}>{row.tribunal || '—'}</td>
                              if (column.key === 'activite') {
                                return (
                                  <td key={column.key} className="verificateur-activite" title={row.activite || undefined}>
                                    {truncateActivite(row.activite || '')}
                                  </td>
                                )
                              }
                              if (column.key === 'forme') return <td key={column.key}>{row.forme_juridique || '—'}</td>
                              if (column.key === 'source') {
                                return (
                                  <td key={column.key}>
                                    {row.source ? (
                                      <span className="verificateur-source">{sourceLabel(row.source)}</span>
                                    ) : (
                                      '—'
                                    )}
                                  </td>
                                )
                              }
                              return (
                                <td key={column.key}>
                                  <span className={`badge ${inscriptionBadgeClass(row.status_inscription)}`}>
                                    {inscriptionLabel(row.status_inscription)}
                                  </span>
                                </td>
                              )
                            })}
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {exportOpen ? (
        <Modal title="Exporter vers Excel" onClose={() => setExportOpen(false)} wide>
          <div className="verificateur-export-modal">
            <p className="muted">
              Choisissez les colonnes Excel et les colonnes de la base à inclure dans le fichier.
              {exportSource === 'saved'
                ? ` ${filteredSavedRows.length} ligne${filteredSavedRows.length > 1 ? 's' : ''} filtrée${
                    filteredSavedRows.length > 1 ? 's' : ''
                  } ${filteredSavedRows.length > 1 ? 'seront exportées' : 'sera exportée'}.`
                : ` ${filteredResults.length} ligne${filteredResults.length > 1 ? 's' : ''} filtrée${
                    filteredResults.length > 1 ? 's' : ''
                  } ${filteredResults.length > 1 ? 'seront exportées' : 'sera exportée'}.`}
            </p>
            <div className="verificateur-export-toolbar">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setExportExcelColumns(exportSource === 'saved' ? savedExcelColumns : columns)
                  setExportDbColumns(listExportDbColumns().map((column) => column.key))
                }}
              >
                Tout sélectionner
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setExportExcelColumns([])
                  setExportDbColumns([])
                }}
              >
                Tout désélectionner
              </button>
            </div>
            {(exportSource === 'saved' ? savedExcelColumns : columns).length > 0 ? (
              <div>
                <div className="verificateur-column-group">
                  <ExcelDocIcon />
                  <strong>Colonnes Excel</strong>
                </div>
                <div className="column-picker-grid">
                  {(exportSource === 'saved' ? savedExcelColumns : columns).map((column) => {
                    const checked = exportExcelColumns.includes(column)
                    return (
                      <label
                        key={`export-excel-${column}`}
                        className={`column-picker-option${checked ? ' is-checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleExportExcelColumn(column)}
                        />
                        <ExcelDocIcon />
                        <span>{column}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
            ) : (
              <p className="muted">Aucune colonne Excel d’origine n’est disponible pour cet export.</p>
            )}
            <div>
              <div className="verificateur-column-group">
                <strong>Colonnes base de données</strong>
              </div>
              <div className="column-picker-grid">
                {listExportDbColumns().map((column) => {
                  const checked = exportDbColumns.includes(column.key)
                  return (
                    <label
                      key={`export-db-${column.key}`}
                      className={`column-picker-option${checked ? ' is-checked' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleExportDbColumn(column.key)}
                      />
                      <span>{column.label}</span>
                    </label>
                  )
                })}
              </div>
            </div>
            <div className="verificateur-actions">
              <button
                type="button"
                className="btn btn-accent"
                onClick={confirmExport}
                disabled={exportExcelColumns.length + exportDbColumns.length === 0}
              >
                Exporter
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setExportOpen(false)}>
                Annuler
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {saveOpen ? (
        <Modal
          title={saveMode === 'create' ? 'Enregistrer la table' : 'Ajouter à une table existante'}
          onClose={() => setSaveOpen(false)}
        >
          <form className="form-grid" onSubmit={(e) => void onSaveSubmit(e)}>
            <p className="muted" style={{ gridColumn: '1 / -1' }}>
              {saveableFilteredCount} ligne{saveableFilteredCount > 1 ? 's' : ''}{' '}
              {filtersActive
                ? `filtrée${saveableFilteredCount > 1 ? 's' : ''}`
                : `affichée${saveableFilteredCount > 1 ? 's' : ''}`}{' '}
              {saveMode === 'create'
                ? `${saveableFilteredCount > 1 ? 'seront enregistrées' : 'sera enregistrée'} dans une table dédiée`
                : `${saveableFilteredCount > 1 ? 'seront ajoutées' : 'sera ajoutée'}`}
              .
            </p>
            {saveMode === 'create' ? (
              <>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="save-name">Nom</label>
                  <input
                    id="save-name"
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    required
                    placeholder="Ex. TPME Casablanca — mars 2026"
                  />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="save-description">Description</label>
                  <textarea
                    id="save-description"
                    value={saveDescription}
                    onChange={(e) => setSaveDescription(e.target.value)}
                    placeholder="Contexte, source du fichier, notes…"
                  />
                </div>
              </>
            ) : (
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label htmlFor="save-target">Table existante</label>
                <select
                  id="save-target"
                  value={saveTargetId}
                  onChange={(e) => setSaveTargetId(e.target.value)}
                  required
                >
                  <option value="">Choisir…</option>
                  {lists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.name}
                    </option>
                  ))}
                </select>
                <p className="field-hint">
                  Les ICE déjà présents seront mis à jour ; les nouveaux seront ajoutés.
                </p>
              </div>
            )}

            <div className="verificateur-actions" style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn btn-accent" disabled={saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setSaveOpen(false)}>
                Annuler
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  )
}
