import PocketBase from 'pocketbase'
import type { AppUser } from '@/types'

const url = import.meta.env.VITE_POCKETBASE_URL || 'http://127.0.0.1:8090'

export const pb = new PocketBase(url)

pb.autoCancellation(false)

export function getCurrentUser(): AppUser | null {
  const model = pb.authStore.model
  if (!model) return null
  return {
    id: model.id,
    email: model.email,
    nom: model.nom ?? '',
    prenom: model.prenom ?? '',
    role: model.role,
    prestataire_id: model.prestataire_id || undefined,
    active: model.active !== false,
  }
}

export function isLoggedIn(): boolean {
  return pb.authStore.isValid
}

export function fileUrl(
  collectionIdOrName: string,
  recordId: string,
  filename: string,
): string {
  return pb.files.getURL(
    { id: recordId, collectionId: collectionIdOrName, collectionName: collectionIdOrName },
    filename,
  )
}

export async function safeList<T>(
  collection: string,
  options?: Record<string, unknown>,
): Promise<T[]> {
  try {
    return await pb.collection(collection).getFullList<T>(options)
  } catch {
    return []
  }
}

export async function listWhereIn<T>(
  collection: string,
  field: string,
  ids: string[],
  options?: Record<string, unknown>,
): Promise<T[]> {
  const unique = [...new Set(ids.filter(Boolean))]
  if (unique.length === 0) return []
  const out: T[] = []
  const size = 20
  for (let i = 0; i < unique.length; i += size) {
    const slice = unique.slice(i, i + size)
    const filter = slice.map((id) => `${field} = "${id}"`).join(' || ')
    const part = await pb.collection(collection).getFullList<T>({ ...options, filter })
    out.push(...part)
  }
  return out
}
