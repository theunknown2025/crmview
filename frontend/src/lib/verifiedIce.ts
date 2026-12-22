import { pb } from '@/lib/pocketbase'
import type { InscriptionStatus, VerifiedIceList, VerifiedIceRow } from '@/types'
import type { IceVerifyResult } from '@/lib/iceVerify'

export type VerifiedRowInput = {
  ice: string
  nom?: string
  status?: string
  province?: string
  tribunal?: string
  activite?: string
  forme_juridique?: string
  source?: string
  found?: boolean
  status_inscription?: InscriptionStatus | ''
  excel_data?: Record<string, string>
}

export function parseExcelColumns(value: VerifiedIceList['excel_columns']): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean)
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value) as unknown
      return Array.isArray(parsed) ? parsed.map((item) => String(item)).filter(Boolean) : []
    } catch {
      return []
    }
  }
  return []
}

export function parseExcelData(value: VerifiedIceRow['excel_data']): Record<string, string> {
  let source: unknown = value
  if (typeof value === 'string' && value.trim()) {
    try {
      source = JSON.parse(value)
    } catch {
      return {}
    }
  }
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {}
  const out: Record<string, string> = {}
  for (const [key, item] of Object.entries(source as Record<string, unknown>)) {
    out[key] = item == null ? '' : String(item)
  }
  return out
}

export function resultToRowInput(
  result: IceVerifyResult,
  statusInscription?: InscriptionStatus | '',
): VerifiedRowInput {
  return {
    ice: result.ice,
    nom: result.company.nom || '',
    status: result.company.status || '',
    province: result.company.province || '',
    tribunal: result.company.tribunal || '',
    activite: result.company.activite || '',
    forme_juridique: result.company.forme_juridique || '',
    source: result.found ? result.source || '' : '',
    found: Boolean(result.found),
    status_inscription: statusInscription || '',
  }
}

function collectionError(err: unknown, fallback: string) {
  if (err && typeof err === 'object') {
    const anyErr = err as {
      status?: number
      message?: string
      response?: { message?: string; data?: unknown }
    }
    const msg = anyErr.response?.message || anyErr.message || ''
    if (msg.toLowerCase().includes('missing or invalid collection')) {
      return 'Collections ICE manquantes. Redémarrez PocketBase pour appliquer les migrations, puis reconnectez-vous.'
    }
    if (msg) return msg
  }
  return err instanceof Error ? err.message : fallback
}

export async function listVerifiedIceLists(): Promise<VerifiedIceList[]> {
  try {
    return await pb.collection('verified_ice_lists').getFullList<VerifiedIceList>({
      sort: '-updated',
    })
  } catch (err) {
    throw new Error(collectionError(err, 'Impossible de charger les tables enregistrées.'))
  }
}

export async function getVerifiedIceRows(listId: string): Promise<VerifiedIceRow[]> {
  try {
    return await pb.collection('verified_ice_rows').getFullList<VerifiedIceRow>({
      filter: `list_id = "${listId}"`,
      sort: 'nom,ice',
    })
  } catch (err) {
    throw new Error(collectionError(err, 'Impossible de charger les lignes.'))
  }
}

export async function createVerifiedIceList(input: {
  name: string
  description?: string
  createdBy?: string
  excelColumns?: string[]
}): Promise<VerifiedIceList> {
  try {
    const payload: Record<string, unknown> = {
      name: input.name.trim(),
      description: input.description?.trim() || '',
      excel_columns: input.excelColumns || [],
    }
    if (input.createdBy) payload.created_by = input.createdBy
    return await pb.collection('verified_ice_lists').create<VerifiedIceList>(payload)
  } catch (err) {
    throw new Error(collectionError(err, 'Impossible de créer la table.'))
  }
}

export async function updateVerifiedIceList(
  id: string,
  input: { name: string; description?: string; excelColumns?: string[] },
): Promise<VerifiedIceList> {
  const payload: Record<string, unknown> = {
    name: input.name.trim(),
    description: input.description?.trim() || '',
  }
  if (input.excelColumns) payload.excel_columns = input.excelColumns
  return pb.collection('verified_ice_lists').update<VerifiedIceList>(id, payload)
}

export async function deleteVerifiedIceList(id: string): Promise<void> {
  await pb.collection('verified_ice_lists').delete(id)
}

export async function updateVerifiedIceRowInscription(
  rowId: string,
  status: InscriptionStatus,
): Promise<VerifiedIceRow> {
  return pb.collection('verified_ice_rows').update<VerifiedIceRow>(rowId, {
    status_inscription: status,
  })
}

/** Create or update rows by (list_id, ice). Returns counts. */
export async function upsertVerifiedIceRows(
  listId: string,
  rows: VerifiedRowInput[],
): Promise<{ created: number; updated: number }> {
  let created = 0
  let updated = 0

  for (const row of rows) {
    const ice = String(row.ice || '').replace(/\D/g, '')
    if (!ice) continue

    const payload = {
      list_id: listId,
      ice,
      nom: row.nom || '',
      status: row.status || '',
      province: row.province || '',
      tribunal: row.tribunal || '',
      activite: row.activite || '',
      forme_juridique: row.forme_juridique || '',
      source: row.source || '',
      found: Boolean(row.found),
      status_inscription: row.status_inscription || '',
      excel_data: row.excel_data || {},
    }

    let existing: VerifiedIceRow | null = null
    try {
      existing = await pb
        .collection('verified_ice_rows')
        .getFirstListItem<VerifiedIceRow>(`list_id = "${listId}" && ice = "${ice}"`)
    } catch {
      existing = null
    }

    if (existing) {
      await pb.collection('verified_ice_rows').update(existing.id, payload)
      updated += 1
    } else {
      await pb.collection('verified_ice_rows').create(payload)
      created += 1
    }
  }

  // bump list updated timestamp
  try {
    const list = await pb.collection('verified_ice_lists').getOne<VerifiedIceList>(listId)
    await pb.collection('verified_ice_lists').update(listId, {
      name: list.name,
      description: list.description || '',
      excel_columns: list.excel_columns || [],
    })
  } catch {
    // ignore
  }

  return { created, updated }
}
