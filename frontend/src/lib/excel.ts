import * as XLSX from 'xlsx'

export interface ExcelTpmeRow {
  code?: string
  nom_entreprise: string
  ice: string
  secteur?: string
  forme_juridique?: string
  province?: string
  tribunal?: string
  tel?: string
  email?: string
}

function normalizeKey(key: string): string {
  return key
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

const FIELD_MAP: Record<string, keyof ExcelTpmeRow> = {
  id: 'code',
  code: 'code',
  identifiant: 'code',
  numero: 'code',
  nomdelentreprise: 'nom_entreprise',
  nomdentreprise: 'nom_entreprise',
  nomentreprise: 'nom_entreprise',
  raisosociale: 'nom_entreprise',
  raisocial: 'nom_entreprise',
  entreprise: 'nom_entreprise',
  nom: 'nom_entreprise',
  ice: 'ice',
  secteur: 'secteur',
  secteurgactivite: 'secteur',
  formejuridique: 'forme_juridique',
  forme: 'forme_juridique',
  province: 'province',
  tribunal: 'tribunal',
  tel: 'tel',
  telephone: 'tel',
  phone: 'tel',
  email: 'email',
  mail: 'email',
}

function readFileWithProgress(file: File, onRatio?: (ratio: number) => void) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader()
    reader.onprogress = (event) => {
      if (!onRatio || !event.lengthComputable || event.total <= 0) return
      onRatio(Math.min(1, event.loaded / event.total))
    }
    reader.onload = () => {
      onRatio?.(1)
      resolve(reader.result as ArrayBuffer)
    }
    reader.onerror = () => reject(reader.error ?? new Error('Lecture du fichier impossible'))
    onRatio?.(0)
    reader.readAsArrayBuffer(file)
  })
}

export async function parseTpmeExcel(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ExcelTpmeRow[]> {
  onProgress?.(6)
  const buffer = await readFileWithProgress(file, (ratio) => {
    onProgress?.(Math.round(6 + ratio * 74))
  })
  onProgress?.(84)
  await new Promise((resolve) => setTimeout(resolve, 0))
  const workbook = XLSX.read(buffer, { type: 'array' })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
  onProgress?.(92)

  return rows
    .map((row) => {
      const mapped: Partial<ExcelTpmeRow> = {}
      for (const [rawKey, value] of Object.entries(row)) {
        const field = FIELD_MAP[normalizeKey(rawKey)]
        if (field) {
          mapped[field] = String(value ?? '').trim()
        }
      }
      return mapped
    })
    .filter((r): r is ExcelTpmeRow => Boolean(r.nom_entreprise && r.ice))
}

export interface ExcelSheetPreview {
  columns: string[]
  rows: Record<string, string>[]
}

function guessIceColumn(columns: string[]): string {
  const exact = columns.find((col) => normalizeKey(col) === 'ice')
  if (exact) return exact
  const soft = columns.find((col) => {
    const key = normalizeKey(col)
    return key.includes('ice') || key.includes('identifiantcommun')
  })
  return soft ?? columns[0] ?? ''
}

export async function parseExcelSheetPreview(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ExcelSheetPreview & { suggestedIceColumn: string }> {
  onProgress?.(6)
  const buffer = await readFileWithProgress(file, (ratio) => {
    onProgress?.(Math.round(6 + ratio * 74))
  })
  onProgress?.(84)
  await new Promise((resolve) => setTimeout(resolve, 0))
  const workbook = XLSX.read(buffer, { type: 'array' })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
  onProgress?.(92)

  const columns: string[] = []
  for (const row of rawRows) {
    for (const key of Object.keys(row)) {
      if (!columns.includes(key)) columns.push(key)
    }
  }

  const rows = rawRows.map((row) => {
    const mapped: Record<string, string> = {}
    for (const col of columns) {
      mapped[col] = String(row[col] ?? '').trim()
    }
    return mapped
  })

  onProgress?.(100)
  return {
    columns,
    rows,
    suggestedIceColumn: guessIceColumn(columns),
  }
}

export function normalizeIceValue(value: string): string {
  return String(value || '').replace(/\D/g, '')
}

function pushPastedIceToken(
  token: string,
  out: { ice: string; raw: string }[],
  seen: Set<string>,
) {
  const raw = token.trim()
  if (!raw) return
  if (raw.toLowerCase() === 'ice') return

  const ice = normalizeIceValue(raw)
  if (ice.length === 15) {
    if (seen.has(ice)) return
    seen.add(ice)
    out.push({ ice, raw })
    return
  }

  if (ice.length > 15 && ice.length % 15 === 0) {
    for (let index = 0; index < ice.length; index += 15) {
      const chunk = ice.slice(index, index + 15)
      if (seen.has(chunk)) continue
      seen.add(chunk)
      out.push({ ice: chunk, raw: chunk })
    }
    return
  }

  if (/\s/.test(raw)) {
    for (const part of raw.split(/\s+/)) pushPastedIceToken(part, out, seen)
    return
  }

  if (!ice || seen.has(ice)) return
  seen.add(ice)
  out.push({ ice, raw })
}

export function parsePastedIceList(text: string): { ice: string; raw: string }[] {
  const out: { ice: string; raw: string }[] = []
  const seen = new Set<string>()
  for (const line of String(text || '').split(/\r?\n/)) {
    for (const token of line.split(/[,;|\t]+/)) {
      pushPastedIceToken(token, out, seen)
    }
  }
  return out
}

export function extractIceList(
  rows: Record<string, string>[],
  iceColumn: string,
): { ice: string; rowIndex: number; raw: string }[] {
  const out: { ice: string; rowIndex: number; raw: string }[] = []
  const seen = new Set<string>()
  rows.forEach((row, rowIndex) => {
    const raw = String(row[iceColumn] ?? '').trim()
    const ice = normalizeIceValue(raw)
    if (!ice || seen.has(ice)) return
    seen.add(ice)
    out.push({ ice, rowIndex, raw })
  })
  return out
}
