import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { useAuth } from '@/context/AuthContext'
import { pb } from '@/lib/pocketbase'
import type { FormationGroup, GroupMember, Tpme, TpmeList } from '@/types'

type GroupWithMembers = FormationGroup & { members?: GroupMember[] }

type EnterpriseRow = {
  id: string
  nom_entreprise: string
  ice: string
  code?: string
  secteur?: string
  forme_juridique?: string
  province?: string
  tribunal?: string
}

type AdvancedFilters = {
  secteur: string[]
  forme_juridique: string[]
  province: string[]
  tribunal: string[]
}

type SortKey = 'code' | 'nom_entreprise'
type SortDir = 'asc' | 'desc'

type TableSort = {
  key: SortKey
  dir: SortDir
}

const EMPTY_FILTERS: AdvancedFilters = {
  secteur: [],
  forme_juridique: [],
  province: [],
  tribunal: [],
}

const DEFAULT_SORT: TableSort = { key: 'nom_entreprise', dir: 'asc' }

const PAGE_SIZE_OPTIONS = [5, 25, 50] as const

const ADVANCED_FILTER_FIELDS: Array<{
  key: keyof AdvancedFilters
  label: string
}> = [
  { key: 'secteur', label: 'Secteur' },
  { key: 'forme_juridique', label: 'Forme juridique' },
  { key: 'province', label: 'Province' },
  { key: 'tribunal', label: 'Tribunal' },
]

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

function IconChevron({ open }: { open?: boolean }) {
  return (
    <svg className={open ? 'is-open' : undefined} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m7 10 5 5 5-5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
      <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function memberTel(value?: string) {
  const trimmed = value?.trim()
  return !trimmed || trimmed === '—' ? '-' : trimmed
}

function displayValue(value?: string) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : '—'
}

function enrichMember(member: GroupMember, tpmeByIce: Map<string, Tpme>): GroupMember {
  const tpme = tpmeByIce.get(member.ice.trim().toLowerCase())
  if (!tpme) return member
  return {
    ...member,
    code: member.code || tpme.code,
    secteur: member.secteur || tpme.secteur,
    forme_juridique: member.forme_juridique || tpme.forme_juridique,
    province: member.province || tpme.province,
    tribunal: member.tribunal || tpme.tribunal,
    tel: member.tel || memberTel(tpme.tel),
  }
}

function memberPayload(groupId: string, row: Tpme) {
  return {
    group_id: groupId,
    nom_entreprise: row.nom_entreprise,
    ice: row.ice,
    tel: memberTel(row.tel),
    code: row.code?.trim() || '',
    secteur: row.secteur?.trim() || '',
    forme_juridique: row.forme_juridique?.trim() || '',
    province: row.province?.trim() || '',
    tribunal: row.tribunal?.trim() || '',
  }
}

function filterEnterpriseRows<T extends EnterpriseRow>(
  rows: T[],
  query: string,
  filters: AdvancedFilters,
): T[] {
  const q = query.trim().toLowerCase()
  return rows.filter((row) => {
    if (q) {
      const name = row.nom_entreprise.toLowerCase()
      const id = (row.code || '').toLowerCase()
      if (!name.includes(q) && !id.includes(q)) return false
    }
    for (const field of ADVANCED_FILTER_FIELDS) {
      const selected = filters[field.key]
      if (selected.length === 0) continue
      const value = (row[field.key] || '').trim()
      if (!selected.includes(value)) return false
    }
    return true
  })
}

function sortValue(row: EnterpriseRow, key: SortKey) {
  return (key === 'code' ? row.code : row.nom_entreprise)?.trim() || ''
}

function sortEnterpriseRows<T extends EnterpriseRow>(rows: T[], sort: TableSort): T[] {
  const factor = sort.dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const left = sortValue(a, sort.key)
    const right = sortValue(b, sort.key)
    if (!left && !right) return 0
    if (!left) return 1
    if (!right) return -1
    return left.localeCompare(right, 'fr', { numeric: true, sensitivity: 'base' }) * factor
  })
}

function nextSort(current: TableSort, key: SortKey): TableSort {
  if (current.key === key) {
    return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
  }
  return { key, dir: 'asc' }
}

function sortHint(key: SortKey, dir: SortDir) {
  if (key === 'code') return dir === 'asc' ? 'croissant' : 'décroissant'
  return dir === 'asc' ? 'A → Z' : 'Z → A'
}

function SortableTh({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string
  sortKey: SortKey
  sort: TableSort
  onSort: (key: SortKey) => void
}) {
  const active = sort.key === sortKey
  const hint = active ? sortHint(sortKey, sort.dir) : sortKey === 'code' ? 'croissant / décroissant' : 'A → Z / Z → A'
  return (
    <th aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        className={`sort-th${active ? ' is-active' : ''}`}
        onClick={() => onSort(sortKey)}
        title={`Classer par ${label} · ${hint}`}
      >
        <span>{label}</span>
        <span className="sort-th-meta">
          {active ? (
            <>
              <span className="sort-th-arrow" aria-hidden="true">
                {sort.dir === 'asc' ? '↑' : '↓'}
              </span>
              <span className="sort-th-hint">{hint}</span>
            </>
          ) : (
            <span className="sort-th-hint muted">⇅</span>
          )}
        </span>
      </button>
    </th>
  )
}

type FilterOption = {
  value: string
  count: number
}

function countByField(rows: EnterpriseRow[], field: keyof AdvancedFilters) {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const value = (row[field] || '').trim()
    if (!value) continue
    counts.set(value, (counts.get(value) || 0) + 1)
  }
  return Array.from(counts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => a.value.localeCompare(b.value, 'fr'))
}

function buildFacetedOptions(
  rows: EnterpriseRow[],
  query: string,
  filters: AdvancedFilters,
): Record<keyof AdvancedFilters, FilterOption[]> {
  const result = {} as Record<keyof AdvancedFilters, FilterOption[]>
  for (const field of ADVANCED_FILTER_FIELDS) {
    const otherFilters: AdvancedFilters = {
      ...filters,
      [field.key]: [],
    }
    const scopedRows = filterEnterpriseRows(rows, query, otherFilters)
    result[field.key] = countByField(scopedRows, field.key)
  }
  return result
}

function FilterColumn({
  label,
  options,
  selected,
  onChange,
}: {
  label: string
  options: FilterOption[]
  selected: string[]
  onChange: (next: string[]) => void
}) {
  const availableTotal = options.reduce((sum, option) => sum + option.count, 0)
  const selectedTotal = options
    .filter((option) => selected.includes(option.value))
    .reduce((sum, option) => sum + option.count, 0)

  function toggle(value: string) {
    if (selected.includes(value)) {
      onChange(selected.filter((item) => item !== value))
      return
    }
    onChange([...selected, value])
  }

  return (
    <div className="filter-column">
      <div className="filter-column-head">
        <div>
          <strong>
            {label} <span className="filter-column-total">{availableTotal}</span>
          </strong>
          <span className="muted">
            {selected.length > 0
              ? `${selected.length} sélectionné${selected.length > 1 ? 's' : ''} · ${selectedTotal}`
              : 'Multi-sélection'}
          </span>
        </div>
        {selected.length > 0 ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([])}>
            Effacer
          </button>
        ) : null}
      </div>
      <div className="filter-column-list">
        {options.length === 0 ? (
          <div className="muted">Aucune valeur</div>
        ) : (
          options.map((option) => {
            const checked = selected.includes(option.value)
            const disabled = option.count === 0 && !checked
            return (
              <label
                key={option.value}
                className={`filter-option${checked ? ' is-checked' : ''}${disabled ? ' is-disabled' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggle(option.value)}
                />
                <span className="filter-option-label">{option.value}</span>
                <span className="filter-option-count">{option.count}</span>
              </label>
            )
          })
        )}
      </div>
    </div>
  )
}

function EnterpriseBrowseNav({
  rows,
  query,
  filters,
  showAdvanced,
  onQueryChange,
  onFiltersChange,
  onShowAdvancedChange,
  resultCount,
}: {
  rows: EnterpriseRow[]
  query: string
  filters: AdvancedFilters
  showAdvanced: boolean
  onQueryChange: (value: string) => void
  onFiltersChange: (value: AdvancedFilters) => void
  onShowAdvancedChange: (open: boolean) => void
  resultCount: number
}) {
  const filterOptions = useMemo(
    () => buildFacetedOptions(rows, query, filters),
    [rows, query, filters],
  )

  const activeAdvancedCount = ADVANCED_FILTER_FIELDS.reduce(
    (sum, field) => sum + filters[field.key].length,
    0,
  )
  const activeFilterCount = (query.trim() ? 1 : 0) + (activeAdvancedCount > 0 ? 1 : 0)

  const selectedChips = ADVANCED_FILTER_FIELDS.flatMap((field) =>
    filters[field.key].map((value) => ({
      key: `${field.key}:${value}`,
      field: field.key,
      label: field.label,
      value,
    })),
  )

  function clearAll() {
    onQueryChange('')
    onFiltersChange(EMPTY_FILTERS)
  }

  function removeChip(field: keyof AdvancedFilters, value: string) {
    onFiltersChange({
      ...filters,
      [field]: filters[field].filter((item) => item !== value),
    })
  }

  return (
    <div className="enterprise-browse stack">
      <div className="row-nav">
        <div className="field row-nav-search">
          <label>Recherche simple (Nom / ID)</label>
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Nom d’entreprise ou ID…"
          />
        </div>
        <div className="row-nav-actions">
          <button
            type="button"
            className={`btn btn-ghost btn-sm${showAdvanced ? ' is-active' : ''}`}
            onClick={() => onShowAdvancedChange(!showAdvanced)}
          >
            {showAdvanced ? 'Masquer les filtres avancés' : 'Filtres avancés'}
            {activeAdvancedCount > 0 ? ` · ${activeAdvancedCount}` : ''}
          </button>
          {activeFilterCount > 0 ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearAll}>
              Réinitialiser
            </button>
          ) : null}
        </div>
      </div>

      {showAdvanced ? (
        <div className="advanced-filters-panel">
          <div className="advanced-filters-head">
            <div>
              <strong>Recherche avancée</strong>
              <span className="muted">Plusieurs critères possibles dans chaque filtre</span>
            </div>
            <span className="muted">
              {resultCount}/{rows.length} résultat{resultCount > 1 ? 's' : ''}
            </span>
          </div>

          {selectedChips.length > 0 ? (
            <div className="filter-chips">
              {selectedChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className="filter-chip"
                  onClick={() => removeChip(chip.field, chip.value)}
                  title={`Retirer ${chip.label}: ${chip.value}`}
                >
                  <span className="filter-chip-label">{chip.label}</span>
                  <span>{chip.value}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          ) : null}

          <div className="advanced-filters-grid">
            {ADVANCED_FILTER_FIELDS.map((field) => (
              <FilterColumn
                key={field.key}
                label={field.label}
                options={filterOptions[field.key]}
                selected={filters[field.key]}
                onChange={(next) => onFiltersChange({ ...filters, [field.key]: next })}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function GroupMembersTable({
  members,
  editable = false,
  onRemoveRow,
}: {
  members: GroupMember[]
  editable?: boolean
  onRemoveRow?: (member: GroupMember) => void
}) {
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<AdvancedFilters>(EMPTY_FILTERS)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [sort, setSort] = useState<TableSort>(DEFAULT_SORT)

  const filtered = useMemo(
    () => filterEnterpriseRows(members, query, filters),
    [members, query, filters],
  )

  const rows = useMemo(() => sortEnterpriseRows(filtered, sort), [filtered, sort])
  const colSpan = editable ? 8 : 7

  return (
    <div className="stack">
      <EnterpriseBrowseNav
        rows={members}
        query={query}
        filters={filters}
        showAdvanced={showAdvanced}
        onQueryChange={setQuery}
        onFiltersChange={setFilters}
        onShowAdvancedChange={setShowAdvanced}
        resultCount={filtered.length}
      />

      <div className="table-caption" style={{ marginBottom: 0 }}>
        {filtered.length}/{members.length} entreprise{members.length > 1 ? 's' : ''}
        {editable ? ' · cliquez sur supprimer pour désélectionner' : ''}
      </div>

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <SortableTh
                label="ID"
                sortKey="code"
                sort={sort}
                onSort={(key) => setSort((prev) => nextSort(prev, key))}
              />
              <th>ICE</th>
              <SortableTh
                label="Nom d’entreprise"
                sortKey="nom_entreprise"
                sort={sort}
                onSort={(key) => setSort((prev) => nextSort(prev, key))}
              />
              <th>Secteur</th>
              <th>Forme juridique</th>
              <th>Province</th>
              <th>Tribunal</th>
              {editable ? <th></th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td>{displayValue(m.code)}</td>
                <td>{m.ice}</td>
                <td>{m.nom_entreprise}</td>
                <td>{displayValue(m.secteur)}</td>
                <td>{displayValue(m.forme_juridique)}</td>
                <td>{displayValue(m.province)}</td>
                <td>{displayValue(m.tribunal)}</td>
                {editable ? (
                  <td className="actions">
                    <IconButton
                      label="Retirer du groupe"
                      tone="danger"
                      onClick={() => onRemoveRow?.(m)}
                    >
                      <IconTrash />
                    </IconButton>
                  </td>
                ) : null}
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="empty">
                  {members.length === 0
                    ? 'Aucune entreprise dans ce groupe.'
                    : 'Aucun résultat pour ces critères.'}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function GroupsPage() {
  const { user } = useAuth()
  const [groups, setGroups] = useState<GroupWithMembers[]>([])
  const [lists, setLists] = useState<TpmeList[]>([])
  const [tpmes, setTpmes] = useState<Tpme[]>([])
  const [listFilter, setListFilter] = useState('')
  const [name, setName] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [openGroupId, setOpenGroupId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZE_OPTIONS)[number]>(25)
  const [page, setPage] = useState(1)
  const [centralQuery, setCentralQuery] = useState('')
  const [centralFilters, setCentralFilters] = useState<AdvancedFilters>(EMPTY_FILTERS)
  const [centralShowAdvanced, setCentralShowAdvanced] = useState(false)
  const [centralSort, setCentralSort] = useState<TableSort>(DEFAULT_SORT)

  const selectedList = useMemo(
    () => lists.find((list) => list.id === listFilter) ?? null,
    [lists, listFilter],
  )

  const listTpmes = useMemo(
    () => (listFilter ? tpmes.filter((row) => row.list_id === listFilter) : []),
    [tpmes, listFilter],
  )

  const filteredTpmes = useMemo(
    () => filterEnterpriseRows(listTpmes, centralQuery, centralFilters),
    [listTpmes, centralQuery, centralFilters],
  )

  const sortedTpmes = useMemo(
    () => sortEnterpriseRows(filteredTpmes, centralSort),
    [filteredTpmes, centralSort],
  )

  const totalPages = Math.max(1, Math.ceil(sortedTpmes.length / pageSize))
  const currentPage = Math.min(page, totalPages)

  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return sortedTpmes.slice(start, start + pageSize)
  }, [sortedTpmes, currentPage, pageSize])

  const selectedInFiltered = useMemo(
    () => filteredTpmes.filter((row) => selected.has(row.id)),
    [filteredTpmes, selected],
  )

  const allSelected =
    filteredTpmes.length > 0 && filteredTpmes.every((row) => selected.has(row.id))
  const isEditing = Boolean(editingId)

  const editingDraftMembers = useMemo(() => {
    if (!editingId) return []
    return tpmes
      .filter((row) => selected.has(row.id))
      .map((row) => ({
        id: row.id,
        group_id: editingId,
        nom_entreprise: row.nom_entreprise,
        ice: row.ice,
        tel: memberTel(row.tel),
        code: row.code,
        secteur: row.secteur,
        forme_juridique: row.forme_juridique,
        province: row.province,
        tribunal: row.tribunal,
      }))
  }, [editingId, selected, tpmes])

  function resetCentralBrowse() {
    setCentralQuery('')
    setCentralFilters(EMPTY_FILTERS)
    setCentralShowAdvanced(false)
    setCentralSort(DEFAULT_SORT)
    setPage(1)
  }

  function onListChange(nextListId: string) {
    setListFilter(nextListId)
    resetCentralBrowse()
    if (!isEditing) {
      setSelected(new Set())
    }
  }

  function onPageSizeChange(nextSize: (typeof PAGE_SIZE_OPTIONS)[number]) {
    setPageSize(nextSize)
    setPage(1)
  }

  async function load() {
    if (!user?.prestataire_id) return
    const pid = user.prestataire_id
    const [groupList, tpmeLists, tpmeRows] = await Promise.all([
      pb.collection('formation_groups').getFullList<FormationGroup>({
        filter: `prestataire_id = "${pid}"`,
        sort: '-created',
      }),
      pb.collection('tpme_lists').getFullList<TpmeList>({
        filter: `prestataire_id = "${pid}"`,
        sort: '-created',
      }),
      pb.collection('tpmes').getFullList<Tpme>({
        filter: `prestataire_id = "${pid}"`,
        sort: 'nom_entreprise',
      }),
    ])

    const tpmeByIce = new Map(
      tpmeRows.map((row) => [row.ice.trim().toLowerCase(), row] as const),
    )

    const withMembers = await Promise.all(
      groupList.map(async (g) => ({
        ...g,
        members: (
          await pb.collection('group_members').getFullList<GroupMember>({
            filter: `group_id = "${g.id}"`,
            sort: 'nom_entreprise',
          })
        ).map((member) => enrichMember(member, tpmeByIce)),
      })),
    )

    setGroups(withMembers)
    setLists(tpmeLists)
    setTpmes(tpmeRows)
  }

  useEffect(() => {
    load().catch(console.error)
  }, [user?.prestataire_id])

  function resetComposer() {
    setName('')
    setSelected(new Set())
    setListFilter('')
    setEditingId(null)
    setError('')
    resetCentralBrowse()
  }

  function toggleAll() {
    setSelected((prev) => {
      const next = new Set(prev)
      if (allSelected) {
        for (const row of filteredTpmes) next.delete(row.id)
      } else {
        for (const row of filteredTpmes) next.add(row.id)
      }
      return next
    })
  }

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function unselectMember(member: GroupMember) {
    const ice = member.ice.trim().toLowerCase()
    setSelected((prev) => {
      const next = new Set(prev)
      for (const row of tpmes) {
        if (row.id === member.id || row.ice.trim().toLowerCase() === ice) {
          next.delete(row.id)
        }
      }
      return next
    })
  }

  function startEdit(group: GroupWithMembers) {
    setPendingDeleteId(null)
    setEditingId(group.id)
    setOpenGroupId(group.id)
    setName(group.name)
    const iceSet = new Set((group.members ?? []).map((m) => m.ice.trim().toLowerCase()))
    const matched = tpmes.filter((row) => iceSet.has(row.ice.trim().toLowerCase()))
    setSelected(new Set(matched.map((row) => row.id)))
    const firstListId = matched[0]?.list_id ?? lists[0]?.id ?? ''
    setListFilter(firstListId)
    resetCentralBrowse()
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function saveGroup(e: FormEvent) {
    e.preventDefault()
    if (!user?.prestataire_id) return
    if (!name.trim() || selected.size === 0) {
      setError('Nom du groupe et au moins une entreprise sélectionnée requis.')
      return
    }

    const membersFromSelection = tpmes.filter((row) => selected.has(row.id))
    if (membersFromSelection.length === 0) {
      setError('Aucune entreprise sélectionnée dans le Tableau Central.')
      return
    }

    setBusy(true)
    setError('')
    try {
      if (editingId) {
        await pb.collection('formation_groups').update(editingId, { name: name.trim() })
        const existing = await pb.collection('group_members').getFullList<GroupMember>({
          filter: `group_id = "${editingId}"`,
        })
        for (const member of existing) {
          await pb.collection('group_members').delete(member.id)
        }
        for (const row of membersFromSelection) {
          await pb.collection('group_members').create(memberPayload(editingId, row))
        }
        setOpenGroupId(editingId)
      } else {
        const group = await pb.collection('formation_groups').create({
          prestataire_id: user.prestataire_id,
          name: name.trim(),
        })
        for (const row of membersFromSelection) {
          await pb.collection('group_members').create(memberPayload(group.id, row))
        }
        setOpenGroupId(group.id)
      }
      resetComposer()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement du groupe impossible')
    } finally {
      setBusy(false)
    }
  }

  async function confirmDeleteGroup(group: GroupWithMembers) {
    setDeletingId(group.id)
    setError('')
    try {
      // Remove dependent dispatchings/plannings first so required relations do not block delete.
      const dispatchings = await pb.collection('dispatchings').getFullList<{ id: string }>({
        filter: `group_id = "${group.id}"`,
      })
      for (const dispatching of dispatchings) {
        const relatedPlannings = await pb.collection('plannings').getFullList<{ id: string }>({
          filter: `dispatching_id = "${dispatching.id}"`,
        })
        for (const planning of relatedPlannings) {
          await pb.collection('plannings').delete(planning.id)
        }
        await pb.collection('dispatchings').delete(dispatching.id)
      }

      await pb.collection('formation_groups').delete(group.id)
      if (editingId === group.id) resetComposer()
      if (openGroupId === group.id) setOpenGroupId(null)
      setPendingDeleteId(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Gestion des groupes</h1>
          <p>Sélectionnez des entreprises depuis vos listes TPME pour constituer vos groupes.</p>
        </div>
      </div>

      <form className="panel stack" onSubmit={saveGroup}>
        {error ? <div className="alert alert-error">{error}</div> : null}
        <div className="table-caption" style={{ marginBottom: 0 }}>
          {isEditing ? 'Modifier le groupe' : 'Nouveau groupe'}
          {isEditing ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetComposer}>
              Annuler
            </button>
          ) : null}
        </div>
        <div className="field">
          <label>Nom du groupe</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="btn btn-accent" type="submit" disabled={busy || selected.size === 0}>
          {isEditing ? 'Enregistrer les modifications' : 'Créer le groupe'}
          {selected.size > 0 ? ` · ${selected.size}` : ''}
        </button>
      </form>

      <div className="panel stack">
        <div className="table-caption" style={{ marginBottom: 0 }}>
          Tableau Central
          {selectedList ? ` · ${selectedList.name}` : ''}
          {listFilter
            ? ` · ${selectedInFiltered.length}/${filteredTpmes.length} sélectionnée${
                filteredTpmes.length > 1 || selectedInFiltered.length > 1 ? 's' : ''
              }`
            : ''}
          {filteredTpmes.length > 0 ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={toggleAll}>
              {allSelected ? 'Tout désélectionner' : 'Tout sélectionner'}
            </button>
          ) : null}
        </div>

        <div className="field">
          <label>Liste TPME</label>
          <select value={listFilter} onChange={(e) => onListChange(e.target.value)} required={!isEditing}>
            <option value="">Sélectionner une liste…</option>
            {lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>
        </div>

        {listFilter && listTpmes.length > 0 ? (
          <>
            <EnterpriseBrowseNav
              rows={listTpmes}
              query={centralQuery}
              filters={centralFilters}
              showAdvanced={centralShowAdvanced}
              onQueryChange={(value) => {
                setCentralQuery(value)
                setPage(1)
              }}
              onFiltersChange={(value) => {
                setCentralFilters(value)
                setPage(1)
              }}
              onShowAdvancedChange={setCentralShowAdvanced}
              resultCount={filteredTpmes.length}
            />

            <div className="table-pager" aria-label="Navigation du tableau">
              <label className="table-pager-rows">
                <span>Rows</span>
                <select
                  value={pageSize}
                  onChange={(e) =>
                    onPageSizeChange(Number(e.target.value) as (typeof PAGE_SIZE_OPTIONS)[number])
                  }
                  aria-label="Nombre de lignes par page"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>

              <div className="table-pager-nav">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm table-pager-arrow"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  aria-label="Page précédente"
                >
                  ‹
                </button>
                <span className="table-pager-page">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm table-pager-arrow"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                  aria-label="Page suivante"
                >
                  ›
                </button>
              </div>
            </div>
          </>
        ) : null}

        {!listFilter ? (
          <div className="muted">
            {lists.length === 0
              ? 'Aucune liste TPME. Créez d’abord une liste dans Listes TPME.'
              : 'Sélectionnez une liste pour afficher ses entreprises.'}
          </div>
        ) : listTpmes.length > 0 ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: '2.5rem' }}>
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Sélectionner toutes les lignes"
                    />
                  </th>
                  <SortableTh
                    label="ID"
                    sortKey="code"
                    sort={centralSort}
                    onSort={(key) => {
                      setCentralSort((prev) => nextSort(prev, key))
                      setPage(1)
                    }}
                  />
                  <th>ICE</th>
                  <SortableTh
                    label="Nom d’entreprise"
                    sortKey="nom_entreprise"
                    sort={centralSort}
                    onSort={(key) => {
                      setCentralSort((prev) => nextSort(prev, key))
                      setPage(1)
                    }}
                  />
                  <th>Secteur</th>
                  <th>Forme juridique</th>
                  <th>Province</th>
                  <th>Tribunal</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => {
                  const checked = selected.has(row.id)
                  return (
                    <tr
                      key={row.id}
                      className={checked ? 'row-selected' : undefined}
                      onClick={() => toggleRow(row.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td onClick={(event) => event.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRow(row.id)}
                          aria-label={`Sélectionner ${row.nom_entreprise}`}
                        />
                      </td>
                      <td>{row.code || '—'}</td>
                      <td>{row.ice}</td>
                      <td>{row.nom_entreprise}</td>
                      <td>{row.secteur || '—'}</td>
                      <td>{row.forme_juridique || '—'}</td>
                      <td>{row.province || '—'}</td>
                      <td>{row.tribunal || '—'}</td>
                    </tr>
                  )
                })}
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="empty">
                      Aucun résultat pour ces critères.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="muted">Cette liste ne contient aucune entreprise.</div>
        )}
      </div>

      <div className="panel stack">
        <div className="table-caption" style={{ marginBottom: 0 }}>
          Groupes
        </div>
        <div className="approval-list">
          {groups.map((g) => {
            const open = openGroupId === g.id
            const pendingDelete = pendingDeleteId === g.id
            const isGroupEditing = editingId === g.id
            const members = isGroupEditing ? editingDraftMembers : (g.members ?? [])
            return (
              <div
                className={`approval-item ${open ? 'is-open' : ''} ${pendingDelete ? 'is-pending-delete' : ''}`}
                key={g.id}
              >
                <div
                  className="approval-item-head"
                  role="button"
                  tabIndex={0}
                  aria-expanded={open}
                  onClick={() => {
                    if (pendingDelete) return
                    setOpenGroupId(open ? null : g.id)
                  }}
                  onKeyDown={(event) => {
                    if (pendingDelete) return
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setOpenGroupId(open ? null : g.id)
                    }
                  }}
                >
                  <span className="approval-chevron">
                    <IconChevron open={open} />
                  </span>
                  <div className="approval-item-main">
                    <strong>{g.name}</strong>
                    <span className="muted">
                      {members.length} entreprise{members.length > 1 ? 's' : ''}
                      {editingId === g.id ? ' · en cours de modification' : ''}
                    </span>
                    {pendingDelete ? (
                      <span className="delete-confirm-msg">
                        Confirmer la suppression de ce groupe et de ses membres ?
                      </span>
                    ) : null}
                  </div>
                  <div className="approval-item-actions" onClick={(event) => event.stopPropagation()}>
                    {pendingDelete ? (
                      <>
                        <IconButton
                          label="Confirmer la suppression"
                          tone="danger"
                          onClick={() => confirmDeleteGroup(g)}
                        >
                          <IconCheck />
                        </IconButton>
                        <IconButton label="Annuler" onClick={() => setPendingDeleteId(null)}>
                          <IconReject />
                        </IconButton>
                        {deletingId === g.id ? <span className="muted">Suppression…</span> : null}
                      </>
                    ) : (
                      <>
                        <IconButton label="Modifier le groupe" onClick={() => startEdit(g)}>
                          <IconEdit />
                        </IconButton>
                        <IconButton
                          label="Supprimer le groupe"
                          tone="danger"
                          onClick={() => {
                            setOpenGroupId(null)
                            setPendingDeleteId(g.id)
                          }}
                        >
                          <IconTrash />
                        </IconButton>
                      </>
                    )}
                  </div>
                </div>

                {open && !pendingDelete ? (
                  <div className="approval-item-body">
                    <GroupMembersTable
                      members={members}
                      editable={isGroupEditing}
                      onRemoveRow={isGroupEditing ? unselectMember : undefined}
                    />
                  </div>
                ) : null}
              </div>
            )
          })}
          {groups.length === 0 ? <div className="empty">Aucun groupe.</div> : null}
        </div>
      </div>
    </div>
  )
}
